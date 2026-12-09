// Carga única e temporária da base da Secretaria. Remover após o uso.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const TOKEN_SHA256 = "7b0a79d76f417df89f7e4c6bf61ac10b0b95fdfe80771f2dbe45744a662c1335";
const CONTRACT_ID = "ctr-001-ebd-exemplo";
const MODULE_KEYS = new Set(["church_units", "church_members"]);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") return json({ error: "method" }, 405);
    const token = req.headers.get("x-load-token") ?? "";
    if (!token || (await sha256Hex(token)) !== TOKEN_SHA256) return json({ error: "forbidden" }, 403);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json();

    if (body.action === "getUnits") {
      const { data, error } = await admin
        .from("platform_module_data")
        .select("data")
        .eq("contract_id", CONTRACT_ID)
        .eq("module_key", "church_units")
        .maybeSingle();
      if (error) return json({ error: error.message }, 500);
      return json({ units: data?.data ?? [] });
    }

    if (body.action === "upsertMembers") {
      if (!Array.isArray(body.rows) || body.rows.length > 1000) return json({ error: "rows" }, 400);
      const rows = body.rows.map((r: Record<string, unknown>) => ({ ...r, contract_id: CONTRACT_ID }));
      const { error } = await admin.from("church_secretariat_members").upsert(rows, { onConflict: "contract_id,id" });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, count: rows.length });
    }

    if (body.action === "putModule") {
      if (!MODULE_KEYS.has(body.moduleKey)) return json({ error: "moduleKey" }, 400);
      const { error } = await admin
        .from("platform_module_data")
        .upsert(
          { contract_id: CONTRACT_ID, module_key: body.moduleKey, data: body.data },
          { onConflict: "contract_id,module_key" },
        );
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (body.action === "count") {
      const { count, error } = await admin
        .from("church_secretariat_members")
        .select("id", { count: "exact", head: true })
        .eq("contract_id", CONTRACT_ID);
      if (error) return json({ error: error.message }, 500);
      return json({ count });
    }

    return json({ error: "action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
