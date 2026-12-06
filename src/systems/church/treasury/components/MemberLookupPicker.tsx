import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { findMemberByMatriculaInput } from "@/systems/church/churchMetrics";
import { TreasuryMemberRecord, useChurchTreasury } from "../useChurchTreasuryStore";

interface MemberLookupFieldsProps {
  matricula: string;
  role: string;
  name: string;
  onChangeMatricula: (val: string) => void;
  onChangeRole: (val: string) => void;
  onChangeName: (val: string) => void;
  onSelectMember: (m: TreasuryMemberRecord) => void;
  disabled?: boolean;
}

export const MemberLookupFields = ({
  matricula,
  role,
  name,
  onChangeMatricula,
  onChangeRole,
  onChangeName,
  onSelectMember,
  disabled,
}: MemberLookupFieldsProps) => {
  const { members } = useChurchTreasury();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const handleMatriculaBlur = () => {
    if (!matricula.trim()) return;
    const found = findMemberByMatriculaInput(members, matricula);
    if (found) {
      onSelectMember(found);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members
      .filter((m) => {
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          String(m.matricula ?? "").includes(q) ||
          (m.role || "").toLowerCase().includes(q) ||
          (m.congregation || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [members, query]);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div className="md:col-span-2">
          <Label className="text-[11px] text-slate-600">Matrícula</Label>
          <Input
            value={matricula}
            disabled={disabled}
            onChange={(e) => {
              const v = e.target.value;
              onChangeMatricula(v);
              const exact = findMemberByMatriculaInput(members, v);
              if (exact) onSelectMember(exact);
            }}
            onBlur={handleMatriculaBlur}
            placeholder="Ex: 19344"
            className="h-8 text-xs bg-white mt-0.5"
          />
        </div>
        <div className="md:col-span-3">
          <Label className="text-[11px] text-slate-600">Cargo</Label>
          <Input
            value={role}
            disabled={disabled}
            onChange={(e) => onChangeRole(e.target.value)}
            placeholder="Membro / Obreiro..."
            className="h-8 text-xs bg-white mt-0.5"
          />
        </div>
        <div className="md:col-span-7 flex items-end gap-1.5">
          <div className="flex-1">
            <Label className="text-[11px] text-slate-600">Nome da Pessoa</Label>
            <Input
              value={name}
              disabled={disabled}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Digite ou clique na lupa para pesquisar no rol..."
              className="h-8 text-xs bg-white mt-0.5"
            />
          </div>
          <Button
            type="button"
            disabled={disabled}
            onClick={() => setSearchOpen(true)}
            className="h-8 px-3 bg-[#1e2d3d] hover:bg-[#14202c] text-white"
            title="Localizar membro na Secretaria"
          >
            <Search className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-sm">Localizar Pessoa / Membro</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar por matrícula, nome, cargo ou congregação..."
              className="h-8 text-xs"
              autoFocus
            />
            <div className="max-h-80 overflow-y-auto border rounded">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Matrícula</TableHead>
                    <TableHead className="text-xs">Nome</TableHead>
                    <TableHead className="text-xs">Cargo</TableHead>
                    <TableHead className="text-xs">Igreja / Congregação</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-xs text-slate-500 py-6">
                        Nenhum membro encontrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((m) => (
                      <TableRow
                        key={m.id}
                        className="cursor-pointer hover:bg-sky-50"
                        onClick={() => {
                          onSelectMember(m);
                          setSearchOpen(false);
                        }}
                      >
                        <TableCell className="py-1.5 text-xs font-mono">
                          {m.matricula ?? "—"}
                        </TableCell>
                        <TableCell className="py-1.5 text-xs font-medium">{m.name}</TableCell>
                        <TableCell className="py-1.5 text-xs">{m.role || "Membro"}</TableCell>
                        <TableCell className="py-1.5 text-xs">{m.congregation}</TableCell>
                        <TableCell className="py-1.5 text-xs">{m.status}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
