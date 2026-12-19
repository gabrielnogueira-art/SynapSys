// Inscrição pública em caravanas: quem tem o link prova a identidade com matrícula, nascimento e CPF do cadastro; nenhum dado do cadastro é devolvido.
// A vaga só é ocupada quando a Secretaria confirma; inscrições pendentes formam fila e não seguram lugar.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "npm:zod@3.25.76";
import { identityMatches, onlyDigits } from "./identity.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const token = z.string().regex(/^[A-Za-z0-9]{16,64}$/);
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("info"), token }),
  z.object({
    action: z.literal("register"), token,
    matricula: z.coerce.number().int().positive().max(99999999),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    cpf: z.string().max(20).transform(onlyDigits).refine((v) => v.length === 11, "Informe o CPF com 11 dígitos"),
    phone: z.string().trim().min(8).max(30),
    guardian: z.object({ name: z.string().trim().min(3).max(120), document: z.string().trim().min(5).max(40), phone: z.string().trim().min(8).max(30), relationship: z.string().trim().min(2).max(40), consent: z.literal(true) }).optional(),
    receipt: z.object({ type: z.string().refine((t) => t in TYPES, "Envie imagem ou PDF"), base64: z.string().min(20).max(7_000_000) }).optional(),
  }),
]);
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
function ageOn(birth: string, ref: string) { const [by, bm, bd] = birth.split("-").map(Number); const [y, m, d] = ref.split("-").map(Number); return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0); }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Confira os dados informados.", fields: parsed.error.flatten().fieldErrors }, 400);
    const input = parsed.data;
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: caravan } = await db.from("church_sede_records").select("id,contract_id,data").eq("area", "caravanas").eq("kind", "caravana").eq("data->>publicToken", input.token).maybeSingle();
    if (!caravan) return json({ error: "Caravana não encontrada. Confira o link recebido." }, 404);
    const c = caravan.data as Record<string, unknown>;
    const { data: contract } = await db.from("platform_contracts").select("data").eq("id", caravan.contract_id).maybeSingle();
    const seats = Math.floor(Number(c.seats) || 0);
    const countBy = async (status: string) => (await db.from("church_caravan_registrations").select("id", { count: "exact", head: true }).eq("caravan_id", caravan.id).eq("status", status)).count ?? 0;
    const [confirmed, waiting] = await Promise.all([countBy("confirmada"), countBy("pendente")]);
    const seatsLeft = seats > 0 ? Math.max(seats - confirmed, 0) : null;
    // Com mais inscrições em conferência do que vagas livres, a nova entra na lista de espera e não paga agora.
    const waitlist = seatsLeft !== null && waiting >= seatsLeft;
    const departure = String(c.departure ?? "");
    const open = c.open !== false && (!departure || departure >= today());
    const price = Number(c.price) || 0;

    if (input.action === "info") {
      return json({ church: (contract?.data as Record<string, unknown> | null)?.clientName ?? "", title: c.title ?? "", destination: c.destination ?? "", departure, returnDate: c.returnDate ?? "", price, pixKey: c.pixKey ?? "", pixName: c.pixName ?? "", pixCity: c.pixCity ?? "", notes: c.notes ?? "", open, seatsLeft, waiting, waitlist });
    }
    if (!open) return json({ error: "As inscrições desta caravana estão encerradas." }, 409);
    const { data: member } = await db.from("church_secretariat_members").select("id,name,congregation,birth_date,cpf").eq("contract_id", caravan.contract_id).eq("matricula", input.matricula).maybeSingle();
    if (!member || !identityMatches(member, input)) return json({ error: "Matrícula, data de nascimento e CPF não conferem com o cadastro. Se o seu CPF não estiver cadastrado, faça a inscrição na Secretaria da igreja." }, 400);
    const minor = ageOn(input.birthDate, departure || today()) < 18;
    if (minor && !input.guardian) return json({ error: "Para menores de 18 anos, preencha a autorização do responsável." }, 400);
    if (!waitlist && price > 0 && !input.receipt) return json({ error: "Envie o comprovante do PIX." }, 400);

    let receiptPath: string | null = null;
    if (input.receipt && !waitlist) {
      let bytes: Uint8Array;
      try { bytes = Uint8Array.from(atob(input.receipt.base64), (ch) => ch.charCodeAt(0)); } catch { return json({ error: "Comprovante inválido." }, 400); }
      if (bytes.byteLength > 5 * 1024 * 1024) return json({ error: "O comprovante deve ter até 5 MB." }, 400);
      receiptPath = `${caravan.contract_id}/caravanas/${caravan.id}/${crypto.randomUUID()}.${TYPES[input.receipt.type]}`;
      const up = await db.storage.from("church-sede-files").upload(receiptPath, bytes, { contentType: input.receipt.type });
      if (up.error) { console.error("receipt upload failed", up.error.message); return json({ error: "Não foi possível enviar o comprovante. Tente novamente." }, 500); }
    }
    const { error } = await db.from("church_caravan_registrations").insert({ contract_id: caravan.contract_id, caravan_id: caravan.id, member_id: member.id, matricula: input.matricula, name: member.name, congregation: member.congregation, birth_date: input.birthDate, phone: input.phone, is_minor: minor, guardian: minor && input.guardian ? { ...input.guardian, consentAt: new Date().toISOString() } : {}, receipt_path: receiptPath, status: "pendente", notes: waitlist ? "Lista de espera — ainda não pagou" : null });
    if (error) {
      if (receiptPath) await db.storage.from("church-sede-files").remove([receiptPath]);
      if (error.code === "23505") return json({ error: "Esta matrícula já está inscrita nesta caravana." }, 409);
      console.error("registration failed", error.message);
      return json({ error: "Não foi possível concluir a inscrição. Tente novamente." }, 500);
    }
    return json({ status: "pendente", waitlist });
  } catch (e) {
    console.error("caravan-signup error", e instanceof Error ? e.message : e);
    return json({ error: "Erro inesperado. Tente novamente." }, 500);
  }
});
