import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Body {
  action: "update_email" | "update_password" | "delete_login";
  class_id: number;
  email?: string;
  password?: string;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return json({ error: "Não autenticado" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Sessão inválida" }, 401);
    const callerId = userData.user.id;

    const body = (await req.json().catch(() => null)) as Body | null;
    const classId = Number(body?.class_id);
    if (!body || !Number.isInteger(classId) || classId <= 0 || !["update_email", "update_password", "delete_login"].includes(body.action)) {
      return json({ error: "Parâmetros ausentes" }, 400);
    }
    // Mesma resposta para classe inexistente e classe de outra igreja: não revela o que existe.
    const denied = () => json({ error: "Sem permissão para esta classe" }, 403);
    const canManageCongregation = async (congregationId: string | null) => {
      if (!congregationId) return false;
      const { data, error } = await admin.rpc("user_can_manage_congregation_structure", {
        _user_id: callerId,
        _congregation_id: congregationId,
      });
      return !error && data === true;
    };

    const { data: klass } = await admin
      .from("classes")
      .select("id, congregation_id")
      .eq("id", classId)
      .maybeSingle();
    if (!klass || !(await canManageCongregation(klass.congregation_id))) return denied();

    // Find existing professor_classe user for this class via teacher_classes
    const { data: tcRows } = await admin
      .from("teacher_classes")
      .select("user_id")
      .eq("class_id", classId);
    const userIds = Array.from(new Set((tcRows ?? []).map((r: any) => r.user_id)));

    let existingUserId: string | null = null;
    if (userIds.length > 0) {
      const { data: urs } = await admin
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds)
        .eq("role", "professor_classe");
      existingUserId = (urs ?? [])[0]?.user_id ?? null;
    }

    // A conta inteira (e-mail, senha, exclusão) só pode ser alterada por quem administra
    // todas as classes desse login e quando ele não acumula nenhum outro papel ou vínculo.
    const accountProblem = async (userId: string): Promise<string | null> => {
      const [{ data: roles }, { data: links }, { count: memberships }] = await Promise.all([
        admin.from("user_roles").select("role").eq("user_id", userId),
        admin.from("teacher_classes").select("class_id, classes(congregation_id)").eq("user_id", userId),
        admin.from("platform_memberships").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("access_level", "professor"),
      ]);
      if (!roles || !links) return "Não foi possível conferir este login. Tente novamente.";
      if (roles.some((r: any) => r.role !== "professor_classe") || (memberships ?? 0) > 0) {
        return "Este login também tem outras funções no sistema. A alteração deve ser feita pelo próprio usuário ou pelo administrador geral.";
      }
      const congregations = Array.from(new Set(links.map((l: any) => l.classes?.congregation_id ?? null)));
      for (const congregationId of congregations) {
        if (!(await canManageCongregation(congregationId))) {
          return "Este login também atende classes de outra congregação. A alteração deve ser feita por quem administra todas elas.";
        }
      }
      return null;
    };

    if (body.action === "delete_login") {
      if (!existingUserId) return json({ ok: true });
      await admin.from("teacher_classes").delete().eq("user_id", existingUserId).eq("class_id", classId);
      // Remove a conta apenas se ela não atende mais nenhuma classe e não tem outra função.
      const { data: remaining } = await admin.from("teacher_classes").select("class_id").eq("user_id", existingUserId);
      if (remaining && remaining.length === 0 && !(await accountProblem(existingUserId))) {
        await admin.from("user_roles").delete().eq("user_id", existingUserId).eq("role", "professor_classe");
        await admin.auth.admin.deleteUser(existingUserId);
      }
      return json({ ok: true });
    }

    if (!existingUserId) return json({ error: "Login inexistente. Crie primeiro." }, 404);
    const problem = await accountProblem(existingUserId);
    if (problem) return json({ error: problem }, 403);

    if (body.action === "update_email") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "E-mail inválido" }, 400);
      const { error } = await admin.auth.admin.updateUserById(existingUserId, { email, email_confirm: true });
      if (error) return json({ error: "Não foi possível alterar o e-mail. Verifique se ele já está em uso." }, 400);
      return json({ ok: true });
    }

    if (body.action === "update_password") {
      if (typeof body.password !== "string" || body.password.length < 6 || body.password.length > 72) return json({ error: "A senha deve ter de 6 a 72 caracteres" }, 400);
      const { error } = await admin.auth.admin.updateUserById(existingUserId, { password: body.password });
      if (error) return json({ error: "Não foi possível alterar a senha. Tente uma senha diferente." }, 400);
      return json({ ok: true });
    }

    return json({ error: "Ação inválida" }, 400);
  } catch (e: any) {
    console.error("update-class-login", e?.message ?? e);
    return json({ error: "Erro interno ao atualizar o login" }, 500);
  }
});