import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { sendWelcomeEmail } from "../_shared/email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const trialDurationDays = 7;
const monthlyPlanAmount = 25000;

type ProvisionRequest = {
  name?: unknown;
  slug?: unknown;
  custom_link_slug?: unknown;
  logo_url?: unknown;
  contact_email?: unknown;
  contact_phone?: unknown;
  description?: unknown;
  admin_email?: unknown;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeOptionalString(value: unknown) {
  const normalized = String(value ?? "").trim();
  return normalized || null;
}

function isExistingUserError(message: string) {
  const normalized = message.toLocaleLowerCase();
  return normalized.includes("already") || normalized.includes("exists") || normalized.includes("registered");
}

async function findUserByEmail(
  adminClient: ReturnType<typeof createClient>,
  email: string,
) {
  const perPage = 1000;

  for (let page = 1; ; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
    if (error) throw error;

    const users = data.users ?? [];
    const existingUser = users.find((user) => user.email?.toLocaleLowerCase() === email);
    if (existingUser) return existingUser;
    if (users.length < perPage) return null;
  }
}

async function rollbackProvision(
  adminClient: ReturnType<typeof createClient>,
  { authUserId, mutuelleId }: { authUserId?: string; mutuelleId?: string },
) {
  if (authUserId) {
    const { error } = await adminClient.auth.admin.deleteUser(authUserId);
    if (error) console.error("provision-mutuelle-admin rollback auth user failed", { message: error.message });
  }

  if (mutuelleId) {
    const { error: subscriptionError } = await adminClient.from("subscriptions").delete().eq("mutuelle_id", mutuelleId);
    if (subscriptionError) console.error("provision-mutuelle-admin rollback subscription failed", { message: subscriptionError.message });

    const { error: mutuelleError } = await adminClient.from("mutuelles").delete().eq("id", mutuelleId);
    if (mutuelleError) console.error("provision-mutuelle-admin rollback mutuelle failed", { message: mutuelleError.message });
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const appUrl = Deno.env.get("APP_URL")?.replace(/\/$/, "") ?? "";
  const smtpHost = Deno.env.get("SMTP_HOST") ?? "";
  const smtpPort = Number(Deno.env.get("SMTP_PORT") ?? "");
  const smtpUser = Deno.env.get("SMTP_USER") ?? "";
  const smtpPassword = Deno.env.get("SMTP_PASSWORD") ?? "";
  const smtpFrom = Deno.env.get("SMTP_FROM") ?? "";

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !appUrl || !smtpHost || smtpPort !== 465 || !smtpUser || !smtpPassword || !smtpFrom) {
    return jsonResponse({ error: "Configuration serveur incomplète." }, 500);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization) return jsonResponse({ error: "Unauthorized" }, 401);

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) return jsonResponse({ error: "Unauthorized" }, 401);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerProfile, error: profileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", callerData.user.id)
    .maybeSingle();
  if (profileError || callerProfile?.role !== "super_admin") {
    return jsonResponse({ error: "Forbidden" }, 403);
  }

  const body = await req.json().catch(() => ({})) as ProvisionRequest;
  const name = normalizeOptionalString(body.name);
  const slug = normalizeOptionalString(body.slug)?.toLocaleLowerCase() ?? null;
  const customLinkSlug = normalizeOptionalString(body.custom_link_slug)?.toLocaleLowerCase() ?? null;
  const adminEmail = normalizeOptionalString(body.admin_email)?.toLocaleLowerCase() ?? null;
  const contactEmail = normalizeOptionalString(body.contact_email)?.toLocaleLowerCase();
  const logoUrl = normalizeOptionalString(body.logo_url);
  const contactPhone = normalizeOptionalString(body.contact_phone);
  const description = normalizeOptionalString(body.description);

  if (!name || !slug || !customLinkSlug || !adminEmail || !emailPattern.test(adminEmail) || !slugPattern.test(slug) || !slugPattern.test(customLinkSlug)) {
    return jsonResponse({ error: "Données de création invalides." }, 400);
  }

  try {
    const [slugResult, linkSlugResult] = await Promise.all([
      adminClient.from("mutuelles").select("id").eq("slug", slug).maybeSingle(),
      adminClient.from("mutuelles").select("id").eq("custom_link_slug", customLinkSlug).maybeSingle(),
    ]);
    if (slugResult.error || linkSlugResult.error) throw slugResult.error ?? linkSlugResult.error;
    if (slugResult.data) return jsonResponse({ error: "Ce slug de mutuelle existe déjà." }, 409);
    if (linkSlugResult.data) return jsonResponse({ error: "Ce lien personnalisé existe déjà." }, 409);

    const existingUser = await findUserByEmail(adminClient, adminEmail);
    if (existingUser) return jsonResponse({ error: "Cet e-mail est déjà associé à un compte." }, 409);

    const { data: mutuelle, error: mutuelleError } = await adminClient
      .from("mutuelles")
      .insert({
        name,
        slug,
        custom_link_slug: customLinkSlug,
        logo_url: logoUrl,
        contact_email: contactEmail,
        contact_phone: contactPhone,
        description,
        status: "trial",
      })
      .select("id, name")
      .single();
    if (mutuelleError || !mutuelle) {
      if (mutuelleError?.code === "23505") return jsonResponse({ error: "Cette mutuelle existe déjà." }, 409);
      throw mutuelleError ?? new Error("Création de la mutuelle impossible.");
    }

    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + trialDurationDays);
    const { error: subscriptionError } = await adminClient.from("subscriptions").insert({
      mutuelle_id: mutuelle.id,
      plan: "monthly",
      status: "trial",
      started_at: now.toISOString(),
      trial_ends_at: trialEnd.toISOString(),
      current_period_start: now.toISOString(),
      current_period_end: trialEnd.toISOString(),
      grace_ends_at: trialEnd.toISOString(),
      auto_renew: false,
      amount: monthlyPlanAmount,
      currency: "XOF",
    });
    if (subscriptionError) {
      console.error("provision-mutuelle-admin subscription creation failed", { message: subscriptionError.message });
      await rollbackProvision(adminClient, { mutuelleId: mutuelle.id });
      return jsonResponse({ error: "Création de la souscription impossible." }, 500);
    }

    const { data: createdUser, error: createUserError } = await adminClient.auth.admin.createUser({
      email: adminEmail,
      email_confirm: true,
      user_metadata: { role: "mutuelle_admin" },
    });
    if (createUserError || !createdUser.user) {
      if (createUserError) console.error("provision-mutuelle-admin user creation failed", { message: createUserError.message });
      await rollbackProvision(adminClient, { mutuelleId: mutuelle.id });
      if (createUserError && isExistingUserError(createUserError.message)) {
        return jsonResponse({ error: "Cet e-mail est déjà associé à un compte." }, 409);
      }
      return jsonResponse({ error: "Création du compte administrateur impossible." }, 500);
    }

    const { error: upsertProfileError } = await adminClient.from("profiles").upsert({
      id: createdUser.user.id,
      mutuelle_id: mutuelle.id,
      role: "mutuelle_admin",
      is_active: true,
    });
    if (upsertProfileError) {
      console.error("provision-mutuelle-admin profile attachment failed", { message: upsertProfileError.message });
      await rollbackProvision(adminClient, { authUserId: createdUser.user.id, mutuelleId: mutuelle.id });
      return jsonResponse({ error: "Rattachement de l’administrateur impossible." }, 500);
    }

    const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email: adminEmail,
      options: { redirectTo: `${appUrl}/activate-account` },
    });
    if (linkError || !linkData.properties?.action_link) {
      console.error("provision-mutuelle-admin link generation failed", { message: linkError?.message });
      await rollbackProvision(adminClient, { authUserId: createdUser.user.id, mutuelleId: mutuelle.id });
      return jsonResponse({ error: "Génération du lien d’activation impossible." }, 500);
    }

    try {
      await sendWelcomeEmail({
        host: smtpHost,
        port: smtpPort,
        user: smtpUser,
        password: smtpPassword,
        from: smtpFrom,
        recipient: adminEmail,
        fullName: mutuelle.name,
        mutuelleName: mutuelle.name,
        portalLink: `${appUrl}/m/${customLinkSlug}`,
        ctaText: "Activer mon compte",
        ctaLink: linkData.properties.action_link,
      });
    } catch (emailError) {
      console.error("provision-mutuelle-admin welcome email delivery failed", {
        message: emailError instanceof Error ? emailError.message : String(emailError),
      });
      await rollbackProvision(adminClient, { authUserId: createdUser.user.id, mutuelleId: mutuelle.id });
      return jsonResponse({ error: "Envoi de l’e-mail d’activation impossible." }, 500);
    }

    const { error: activityError } = await adminClient.from("activity_log").insert({
      mutuelle_id: mutuelle.id,
      actor_id: callerData.user.id,
      action: "mutuelle_provisioned",
      details: { admin_email: adminEmail },
    });

    return jsonResponse({
      mutuelle: { id: mutuelle.id, name: mutuelle.name },
      warning: activityError ? "Mutuelle créée, journalisation indisponible." : undefined,
    }, 201);
  } catch (error) {
    console.error("provision-mutuelle-admin unhandled error", {
      message: error instanceof Error ? error.message : String(error),
      name: error instanceof Error ? error.name : undefined,
      stack: error instanceof Error ? error.stack : undefined,
    });
    return jsonResponse({ error: "Création de la mutuelle impossible." }, 500);
  }
});
