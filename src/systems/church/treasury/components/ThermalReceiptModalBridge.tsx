import { useState } from "react";
import { Loader2, Paperclip, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { extractReceiptTextFromFile } from "@/platform/labs/clientReceiptExtractor";
import { parsePixReceiptText } from "@/platform/labs/pixReceiptParser";
import {
  ThermalReceiptDialog,
  ThermalReceiptEntry,
} from "@/systems/church/ThermalReceiptDialog";
import { TreasuryEntry } from "../treasuryTypes";
import { useChurchTreasury } from "../useChurchTreasuryStore";

export function useTreasuryReceiptOpener() {
  const { store, operatorInfo } = useChurchTreasury();
  const [open, setOpen] = useState(false);
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">(
    store.defaults.receiptPaperWidth || "80mm"
  );
  const [entry, setEntry] = useState<ThermalReceiptEntry | null>(null);

  const openReceipt = (item: TreasuryEntry, customPaper?: "58mm" | "80mm") => {
    setPaperWidth(customPaper || store.defaults.receiptPaperWidth || "80mm");
    setEntry({
      id: item.id,
      receiptNumber:
        item.receiptNumber ||
        item.documentNumber ||
        String(item.launchNumber ?? "0001"),
      date: item.date,
      referenceMonth: item.referenceMonth,
      type: item.type,
      purpose: item.category,
      department: item.department,
      documentType: item.documentType,
      bankAccount: item.bankAccount || "CAIXA",
      paymentMethod: item.paymentMethod || "Dinheiro",
      contributorName: item.contributorName || item.supplierName || item.description,
      contributorMatricula: item.contributorMatricula,
      contributorRole: item.contributorRole || "Membro",
      congregation: item.congregation,
      description: item.description,
      notes: item.notes,
      amount: item.amount,
      createdAtIso: item.createdAtIso || new Date().toISOString(),
      createdByName: item.createdByName || operatorInfo.name,
      createdByEmail: item.createdByEmail || operatorInfo.email,
    });
    setOpen(true);
  };

  const ReceiptModal = () => (
    <ThermalReceiptDialog
      open={open}
      onOpenChange={setOpen}
      entry={entry}
      churchHeader={store.defaults.churchHeader}
      paperWidth={paperWidth}
    />
  );

  return { openReceipt, ReceiptModal };
}

export interface AttachmentMetadataResult {
  attachmentName: string;
  attachmentHash?: string;
  attachmentUrl?: string;
  pixE2E?: string;
  detectedAmount?: number;
  detectedDate?: string;
}

async function computeFileSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 24);
}

export const AttachmentMetadataDialog = ({
  open,
  onOpenChange,
  initial,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Partial<AttachmentMetadataResult>;
  onConfirm: (meta: AttachmentMetadataResult) => void;
}) => {
  const { store, operatorInfo } = useChurchTreasury();
  const { toast } = useToast();
  const [attachmentName, setAttachmentName] = useState(initial?.attachmentName || "");
  const [attachmentHash, setAttachmentHash] = useState(initial?.attachmentHash || "");
  const [attachmentUrl, setAttachmentUrl] = useState(initial?.attachmentUrl || "");
  const [pixE2E, setPixE2E] = useState(initial?.pixE2E || "");
  const [detectedAmount, setDetectedAmount] = useState<number | undefined>();
  const [detectedDate, setDetectedDate] = useState<string | undefined>();
  const [reading, setReading] = useState(false);
  const [progressMsg, setProgressMsg] = useState("");

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    setProgressMsg("Calculando assinatura SHA-256 e lendo comprovante localmente...");
    try {
      const [hash, extracted] = await Promise.all([
        computeFileSha256(file),
        extractReceiptTextFromFile(file, (s) => setProgressMsg(s)),
      ]);
      const pixAcc = store.checkingAccounts.find((a) => a.pixKey);
      const parsed = parsePixReceiptText(extracted.text, {
        churchName: store.defaults.churchHeader.churchName,
        churchCnpj: store.defaults.churchHeader.cnpj || "",
        pixKey: pixAcc?.pixKey || "",
        pixKeyType: "cnpj",
        bankName: pixAcc?.bankName || "",
      });
      setAttachmentName(file.name);
      setAttachmentHash(hash);
      if (parsed.e2eCode) setPixE2E(parsed.e2eCode);
      if (parsed.amount && parsed.amount > 0) setDetectedAmount(parsed.amount);
      if (parsed.paidAtIso) setDetectedDate(parsed.paidAtIso.slice(0, 10));
      toast({
        title: "Comprovante analisado (Zero Storage)",
        description: parsed.amount
          ? `Valor detectado: R$ ${parsed.amount.toFixed(2)}. Arquivo não enviado ao servidor.`
          : "Hash SHA-256 registrado sem armazenar binário.",
      });
    } catch {
      toast({ variant: "destructive", title: "Não foi possível ler o arquivo" });
    } finally {
      setReading(false);
      setProgressMsg("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-sm flex items-center gap-2">
            <Paperclip className="h-4 w-4 text-sky-700" />
            Anexar Comprovante / Leitor PIX (Zero File Storage)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="p-3 rounded border border-emerald-200 bg-emerald-50 text-emerald-900 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
            <span>
              Economia de armazenamento: os PDFs/prints são lidos 100% no seu navegador. Apenas o nome, hash SHA-256 e ID E2E ficam gravados para auditoria.
            </span>
          </div>

          <div>
            <Label className="text-xs">Ler Comprovante PIX / Nota Fiscal (.pdf, .png, .jpg)</Label>
            <Input
              type="file"
              accept=".pdf,image/*,.txt"
              disabled={reading}
              onChange={(e) => void handleFilePick(e.target.files?.[0])}
              className="mt-1 text-xs h-9"
            />
            {reading && (
              <div className="flex items-center gap-2 text-sky-700 mt-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{progressMsg}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <Label className="text-xs">Nome do Comprovante</Label>
              <Input
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                placeholder="comprovante_pix.pdf"
                className="h-8 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">ID E2E / Autenticação</Label>
              <Input
                value={pixE2E}
                onChange={(e) => setPixE2E(e.target.value)}
                placeholder="E18236120..."
                className="h-8 text-xs mt-1 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <Label className="text-xs">Hash SHA-256 (Auditável)</Label>
              <Input
                value={attachmentHash}
                onChange={(e) => setAttachmentHash(e.target.value)}
                className="h-8 text-xs mt-1 font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">Link Externo (Drive/Pasta — opcional)</Label>
              <Input
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="https://..."
                className="h-8 text-xs mt-1"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onConfirm({
                attachmentName: attachmentName.trim() || "Comprovante vinculado",
                attachmentHash: attachmentHash.trim() || undefined,
                attachmentUrl: attachmentUrl.trim() || undefined,
                pixE2E: pixE2E.trim() || undefined,
                detectedAmount,
                detectedDate,
              });
              onOpenChange(false);
            }}
          >
            Confirmar Vínculo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
