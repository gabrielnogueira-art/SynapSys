import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import QRCode from "qrcode";
import { CheckCircle2, Copy, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { generatePixBrCode } from "@/systems/church/treasury/pixAndOfxUtils";
import { brl, fmtDate, isMinorOnTrip, todayBrasilia, travelAuthorizationHtml } from "@/systems/church/secretariat/sede/sedeRules";
import { printSedeHtml } from "@/systems/church/secretariat/sede/useSedeRecords";

interface CaravanInfo { church: string; title: string; destination: string; departure: string; returnDate: string; price: number; pixKey: string; pixName: string; pixCity: string; notes: string; open: boolean; seatsLeft: number | null; waiting: number; waitlist: boolean }
const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/caravan-signup`;
async function call<T>(body: unknown): Promise<T> {
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
  const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Não foi possível falar com o servidor. Tente novamente.");
  return data as T;
}
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(",")[1] ?? ""); r.onerror = () => reject(new Error("Não foi possível ler o arquivo.")); r.readAsDataURL(file); });

export default function CaravanSignup() {
  const { token = "" } = useParams();
  const { toast } = useToast();
  const [info, setInfo] = useState<{ data?: CaravanInfo; error?: Error; isLoading: boolean }>({ isLoading: true });
  useEffect(() => {
    let active = true; setInfo({ isLoading: true });
    call<CaravanInfo>({ action: "info", token }).then((data) => { if (active) setInfo({ data, isLoading: false }); }, (error: Error) => { if (active) setInfo({ error, isLoading: false }); });
    return () => { active = false; };
  }, [token]);
  const [form, setForm] = useState({ matricula: "", birthDate: "", cpf: "", phone: "" });
  const [guardian, setGuardian] = useState({ name: "", document: "", phone: "", relationship: "", consent: false });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<{ waitlist: boolean } | null>(null);
  const [childName, setChildName] = useState("");
  const [qr, setQr] = useState("");
  const c = info.data;
  const pixCode = c && c.price > 0 && c.pixKey ? generatePixBrCode({ pixKey: c.pixKey, merchantName: c.pixName || c.church, merchantCity: c.pixCity, amount: c.price, txid: "CARAVANA" }) : "";
  useEffect(() => { if (pixCode) void QRCode.toDataURL(pixCode, { margin: 1, width: 240 }).then(setQr).catch(() => setQr("")); }, [pixCode]);
  useEffect(() => { if (c?.title) document.title = `Inscrição — ${c.title}`; }, [c?.title]);
  const minor = !!c && !!form.birthDate && isMinorOnTrip(form.birthDate, c.departure || todayBrasilia());

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!c) return;
    const matricula = Number(form.matricula.replace(/\D/g, ""));
    const fail = !matricula ? "Informe sua matrícula." : !form.birthDate ? "Informe sua data de nascimento." : form.cpf.replace(/\D/g, "").length !== 11 ? "Informe o CPF de quem vai viajar, com 11 dígitos." : form.phone.replace(/\D/g, "").length < 8 ? "Informe um telefone para contato."
      : minor && (!guardian.name.trim() || !guardian.document.trim() || !guardian.phone.trim() || !guardian.relationship.trim() || childName.trim().length < 3) ? "Preencha o nome do menor e todos os dados do responsável."
      : minor && !guardian.consent ? "O responsável precisa marcar a autorização." : c.price > 0 && !c.waitlist && !file ? "Envie o comprovante do PIX." : file && file.size > 5 * 1024 * 1024 ? "O comprovante deve ter até 5 MB." : null;
    if (fail) { setProblem(fail); return; }
    setBusy(true); setProblem(null);
    try {
      const receipt = file && !c.waitlist ? { type: file.type, base64: await toBase64(file) } : undefined;
      setDone(await call<{ waitlist: boolean }>({ action: "register", token, matricula, birthDate: form.birthDate, cpf: form.cpf, phone: form.phone, guardian: minor ? guardian : undefined, receipt }));
    } catch (err) { setProblem(err instanceof Error ? err.message : "Não foi possível concluir a inscrição."); }
    setBusy(false);
  }
  const printTerm = () => c && done && printSedeHtml(travelAuthorizationHtml({ church: c.church, caravan: c.title, destination: c.destination, departure: c.departure, returnDate: c.returnDate, child: childName.trim(), childBirth: form.birthDate, matricula: form.matricula, guardian }));

  return <main className="min-h-screen bg-muted/40 px-4 py-8 sm:py-12">
    <div className="mx-auto max-w-xl rounded-lg border border-border bg-background p-5 sm:p-8 shadow-sm">
      {info.isLoading ? <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando a caravana…</p>
        : info.error || !c ? <div role="alert"><h1 className="text-xl font-semibold">Inscrição indisponível</h1><p className="mt-2 text-muted-foreground">{info.error?.message ?? "Confira o link recebido."}</p></div>
        : <>
          <p className="text-sm text-muted-foreground">{c.church}</p>
          <h1 className="text-2xl font-semibold mt-1">{c.title}</h1>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm"><div><dt className="text-muted-foreground">Destino</dt><dd className="font-medium">{c.destination}</dd></div><div><dt className="text-muted-foreground">Valor por pessoa</dt><dd className="font-medium">{c.price > 0 ? brl(c.price) : "Gratuita"}</dd></div><div><dt className="text-muted-foreground">Saída</dt><dd className="font-medium">{fmtDate(c.departure)}</dd></div><div><dt className="text-muted-foreground">{c.returnDate ? "Retorno" : "Vagas"}</dt><dd className="font-medium">{c.returnDate ? fmtDate(c.returnDate) : c.seatsLeft === null ? "Sem limite" : c.seatsLeft}</dd></div></dl>
          {c.seatsLeft !== null && <p className="mt-2 text-sm">Vagas ainda não confirmadas: <strong>{c.seatsLeft}</strong>{c.waiting > 0 && <> · Inscrições em conferência: <strong>{c.waiting}</strong></>}</p>}
          {c.notes && <p className="mt-4 text-sm whitespace-pre-wrap border-l-2 border-border pl-3">{c.notes}</p>}
          <hr className="my-6 border-border" />
          {done ? <div className="space-y-3"><h2 className="text-lg font-semibold flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-primary" />Inscrição recebida</h2>
              {done.waitlist ? <p>Você está na <strong>lista de espera</strong>. Não faça o pagamento agora: a Secretaria entra em contato se a vaga abrir.</p>
                : <p>Sua inscrição fica <strong>pendente</strong>. A vaga é garantida quando a Secretaria conferir o pagamento, por ordem de confirmação.</p>}
              {minor && <><p className="text-sm">Imprima a autorização, peça ao responsável para assinar e entregue na Secretaria antes da viagem.</p><Button onClick={printTerm}><Printer className="h-4 w-4 mr-2" />Imprimir autorização do responsável</Button></>}</div>
            : !c.open ? <p role="status" className="font-medium">As inscrições desta caravana estão encerradas.</p>
            : <form onSubmit={(e) => void submit(e)} className="space-y-6" noValidate>
              <section className="space-y-3"><h2 className="font-semibold">1. Seus dados</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1"><Label htmlFor="cv-matricula">Matrícula na igreja</Label><Input id="cv-matricula" inputMode="numeric" value={form.matricula} onChange={(e) => setForm((f) => ({ ...f, matricula: e.target.value }))} /></div>
                  <div className="space-y-1"><Label htmlFor="cv-birth">Data de nascimento</Label><Input id="cv-birth" type="date" value={form.birthDate} onChange={(e) => setForm((f) => ({ ...f, birthDate: e.target.value }))} /></div>
                  <div className="space-y-1"><Label htmlFor="cv-cpf">CPF de quem vai viajar</Label><Input id="cv-cpf" inputMode="numeric" autoComplete="off" maxLength={14} value={form.cpf} onChange={(e) => setForm((f) => ({ ...f, cpf: e.target.value }))} /></div>
                  <div className="space-y-1"><Label htmlFor="cv-phone">Telefone / WhatsApp</Label><Input id="cv-phone" type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
                </div><p className="text-xs text-muted-foreground">Matrícula, nascimento e CPF precisam ser os do cadastro da igreja. Se o CPF não estiver cadastrado, a inscrição é feita na Secretaria.</p>
                {c.waitlist && <p role="status" className="rounded-md border border-border bg-muted p-3 text-sm">As vagas livres já têm inscrições aguardando conferência. Você pode entrar na <strong>lista de espera</strong> sem pagar agora.</p>}</section>
              {minor && <section className="space-y-3"><h2 className="font-semibold">Autorização do responsável</h2><p className="text-sm text-muted-foreground">Quem tem menos de 18 anos na data da viagem só viaja com autorização.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 sm:col-span-2"><Label htmlFor="cv-child-name">Nome completo do menor</Label><Input id="cv-child-name" value={childName} onChange={(e) => setChildName(e.target.value)} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label htmlFor="cv-g-name">Nome completo do responsável</Label><Input id="cv-g-name" value={guardian.name} onChange={(e) => setGuardian((g) => ({ ...g, name: e.target.value }))} /></div>
                  <div className="space-y-1"><Label htmlFor="cv-g-doc">CPF ou RG do responsável</Label><Input id="cv-g-doc" value={guardian.document} onChange={(e) => setGuardian((g) => ({ ...g, document: e.target.value }))} /></div>
                  <div className="space-y-1"><Label htmlFor="cv-g-rel">Parentesco</Label><Input id="cv-g-rel" placeholder="Mãe, pai, tutor…" value={guardian.relationship} onChange={(e) => setGuardian((g) => ({ ...g, relationship: e.target.value }))} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label htmlFor="cv-g-phone">Telefone do responsável</Label><Input id="cv-g-phone" type="tel" value={guardian.phone} onChange={(e) => setGuardian((g) => ({ ...g, phone: e.target.value }))} /></div>
                </div>
                <div className="flex items-start gap-2"><Checkbox id="cv-g-consent" className="mt-1" checked={guardian.consent} onCheckedChange={(v) => setGuardian((g) => ({ ...g, consent: v === true }))} /><Label htmlFor="cv-g-consent" className="leading-snug font-normal">Sou o responsável legal e autorizo a participação do menor nesta caravana.</Label></div></section>}
              {c.price > 0 && !c.waitlist && <section className="space-y-3"><h2 className="font-semibold">{minor ? "3" : "2"}. Pagamento por PIX — {brl(c.price)}</h2>
                {pixCode ? <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">{qr && <img src={qr} alt="QR Code do PIX da igreja" width={180} height={180} className="rounded border border-border" />}
                  <div className="space-y-2 text-sm min-w-0 w-full"><p>Chave PIX: <strong className="break-all">{c.pixKey}</strong></p><p className="text-muted-foreground">Recebedor: {c.pixName || c.church}</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(pixCode).then(() => toast({ title: "Código PIX copiado" }), () => toast({ title: "Copie a chave PIX manualmente", variant: "destructive" }))}><Copy className="h-4 w-4 mr-2" />Copiar PIX copia e cola</Button></div></div>
                  : <p className="text-sm text-muted-foreground">Pague com a chave PIX informada pela igreja.</p>}
                <div className="space-y-1"><Label htmlFor="cv-receipt">Comprovante do PIX (imagem ou PDF, até 5 MB)</Label><Input id="cv-receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div></section>}
              {problem && <p role="alert" className="text-sm text-destructive font-medium">{problem}</p>}
              <Button type="submit" disabled={busy} className="w-full">{busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Enviar inscrição</Button>
            </form>}
        </>}
    </div>
  </main>;
}
