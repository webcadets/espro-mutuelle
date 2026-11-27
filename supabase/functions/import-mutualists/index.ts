import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { sendWelcomeEmail } from "../_shared/email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type ImportRow = {
  sourceRowNumber?: unknown;
  values?: {
    full_name?: unknown;
    email?: unknown;
    phone?: unknown;
    member_number?: unknown;
    employee_number?: unknown;
    first_name?: unknown;
    last_name?: unknown;
    gender?: unknown;
    birth_date?: unknown;
    city?: unknown;
    department?: unknown;
    status?: unknown;
    notes?: unknown;
  };
};

type ImportError = {
  sourceRowNumber: number;
  message: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[1-9]\d{7,14}$/;
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateTemporaryCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const values = crypto.getRandomValues(new Uint32Array(8));
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
}

function splitFullName(fullName: string) {
  const [firstName = "", ...lastNameParts] = fullName.split(/\s+/);
  return { firstName, lastName: lastNameParts.join(" ") };
}

function optionalString(value: unknown) {
  const normalized = String(value ?? "").trim();
  return normalized || null;
}

function addIfPresent(target: Record<string, unknown>, key: string, value: unknown) {
  const normalized = optionalString(value);
  if (normalized !== null) target[key] = normalized;
}

async function findAuthUserByEmail(adminClient: ReturnType<typeof createClient>, email: string) {
  const { data, error } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users.find((user) => (user.email ?? "").toLocaleLowerCase() === email) ?? null;
}

Deno.serve(async (req: Request) => {
  try {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const smtpHost = Deno.env.get("SMTP_HOST") ?? "";
  const smtpPort = Number(Deno.env.get("SMTP_PORT") ?? "");
  const smtpUser = Deno.env.get("SMTP_USER") ?? "";
  const smtpPassword = Deno.env.get("SMTP_PASSWORD") ?? "";
  const smtpFrom = Deno.env.get("SMTP_FROM") ?? "";
  const appUrl = Deno.env.get("APP_URL")?.replace(/\/$/, "") ?? "";

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !smtpHost || smtpPort !== 465 || !smtpUser || !smtpPassword || !smtpFrom || !appUrl) {
    return jsonResponse({ error: "Configuration serveur incomplète." }, 500);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization) return jsonResponse({ error: "Unauthorized" }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return jsonResponse({ error: "Unauthorized" }, 401);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerProfile, error: profileError } = await adminClient
    .from("profiles")
    .select("mutuelle_id, role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profileError || callerProfile?.role !== "mutuelle_admin" || !callerProfile.mutuelle_id) {
    return jsonResponse({ error: "Forbidden" }, 403);
  }

  const { data: mutuelle, error: mutuelleError } = await adminClient
    .from("mutuelles")
    .select("name, custom_link_slug")
    .eq("id", callerProfile.mutuelle_id)
    .single();
  if (mutuelleError || !mutuelle) return jsonResponse({ error: "Mutuelle introuvable." }, 404);

  const body = await req.json().catch(() => ({})) as { rows?: ImportRow[]; comment?: unknown };
  if (!Array.isArray(body.rows) || body.rows.length === 0) return jsonResponse({ error: "Aucune ligne à importer." }, 400);

  const portalLink = `${appUrl}/m/${mutuelle.custom_link_slug}`;
  const importComment = optionalString(body.comment);
  const errors: ImportError[] = [];
  const linesRead = body.rows.length;
  let membersCreated = 0;
  let membersUpdated = 0;
  let authCreated = 0;
  let profilesCreated = 0;
  let profilesUpdated = 0;
  let duplicates = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of body.rows) {
    const sourceRowNumber = Number(row.sourceRowNumber) || 0;
    const fullName = String(row.values?.full_name ?? "").trim();
    const email = String(row.values?.email ?? "").trim().toLocaleLowerCase();
    const phone = String(row.values?.phone ?? "").replace(/[\s.-]/g, "");
    const authPhone = phone.startsWith("+") ? phone : `+${phone}`;
    const { firstName, lastName } = splitFullName(fullName);

    if (fullName.length < 2 || !emailPattern.test(email) || !phonePattern.test(phone)) {
      failed += 1;
      errors.push({ sourceRowNumber, message: "Données mutualiste invalides." });
      continue;
    }

    const memberNumber = optionalString(row.values?.member_number);
    const { data: existingMember, error: memberLookupError } = await (memberNumber
      ? adminClient.from("members").select("id").eq("mutuelle_id", callerProfile.mutuelle_id).eq("member_number", memberNumber)
      : adminClient.from("members").select("id").eq("mutuelle_id", callerProfile.mutuelle_id).eq("email", email)
    ).maybeSingle();
    if (memberLookupError) {
      failed += 1;
      errors.push({ sourceRowNumber, message: `Recherche du membre impossible : ${memberLookupError.message}` });
      continue;
    }
    // Un mutualiste est "nouveau" s'il n'a pas encore de fiche membre dans CETTE mutuelle,
    // même si un compte Auth existe déjà ailleurs (réutilisation d'e-mail).
    const isNewMutualist = !existingMember;

    let authUser = await findAuthUserByEmail(adminClient, email).catch((error) => {
      failed += 1;
      errors.push({ sourceRowNumber, message: error instanceof Error ? error.message : "Recherche du compte impossible." });
      return null;
    });
    let temporaryCode = "";
    let createdAuthUser = false;

    if (!authUser) {
      temporaryCode = generateTemporaryCode();
      const { data: createdUser, error: createError } = await adminClient.auth.admin.createUser({
        email,
        email_confirm: true,
        phone: authPhone,
        phone_confirm: true,
        password: temporaryCode,
        user_metadata: { full_name: fullName, role: "mutualist" },
      });

      if (createError || !createdUser.user) {
        failed += 1;
        errors.push({ sourceRowNumber, message: createError?.message ?? "Création du compte impossible." });
        continue;
      }
      authUser = createdUser.user;
      createdAuthUser = true;
      authCreated += 1;
    } else if (isNewMutualist) {
      // Compte Auth déjà existant (e-mail réutilisé) mais nouveau mutualiste pour cette mutuelle :
      // on émet un nouveau code provisoire sans supprimer le compte existant.
      temporaryCode = generateTemporaryCode();
      const { error: updateAuthError } = await adminClient.auth.admin.updateUserById(authUser.id, {
        password: temporaryCode,
        phone: authPhone,
        phone_confirm: true,
      });
      if (updateAuthError) {
        failed += 1;
        errors.push({ sourceRowNumber, message: updateAuthError.message });
        continue;
      }
    }
    // Mutualiste déjà existant dans cette mutuelle : ni code, ni mot de passe ne sont modifiés.

    const { data: existingProfile, error: existingProfileError } = await adminClient
      .from("profiles")
      .select("id, is_active")
      .eq("id", authUser.id)
      .maybeSingle();
    if (existingProfileError) {
      if (createdAuthUser) await adminClient.auth.admin.deleteUser(authUser.id);
      failed += 1;
      errors.push({ sourceRowNumber, message: existingProfileError.message });
      continue;
    }

    const { data: updatedProfile, error: updateProfileError } = await adminClient
      .from("profiles")
      .upsert({ id: authUser.id, mutuelle_id: callerProfile.mutuelle_id, role: "mutualist", full_name: fullName, phone, is_active: existingProfile?.is_active ?? true })
      .select("id")
      .single();
    if (updateProfileError || !updatedProfile) {
      if (createdAuthUser) await adminClient.auth.admin.deleteUser(authUser.id);
      failed += 1;
      errors.push({ sourceRowNumber, message: updateProfileError?.message ?? "Association à la mutuelle impossible." });
      continue;
    }
    if (existingProfile) profilesUpdated += 1;
    else profilesCreated += 1;

    const memberPayload: Record<string, unknown> = {
      mutuelle_id: callerProfile.mutuelle_id,
      first_name: optionalString(row.values?.first_name) ?? firstName,
      last_name: optionalString(row.values?.last_name) ?? lastName,
      phone,
      email,
      status: optionalString(row.values?.status) ?? "active",
    };
    addIfPresent(memberPayload, "member_number", row.values?.member_number);
    addIfPresent(memberPayload, "employee_number", row.values?.employee_number);
    addIfPresent(memberPayload, "gender", row.values?.gender);
    addIfPresent(memberPayload, "birth_date", row.values?.birth_date);
    addIfPresent(memberPayload, "city", row.values?.city);
    addIfPresent(memberPayload, "department", row.values?.department);
    addIfPresent(memberPayload, "notes", row.values?.notes);

    let memberId: string;
    if (existingMember) {
      duplicates += 1;
      skipped += 1;
      const { error: memberUpdateError } = await adminClient.from("members").update(memberPayload).eq("id", existingMember.id);
      if (memberUpdateError) {
        failed += 1;
        errors.push({ sourceRowNumber, message: `Mise à jour du membre impossible : ${memberUpdateError.message}` });
        continue;
      }
      membersUpdated += 1;
      memberId = existingMember.id;
    } else {
      const { data: createdMember, error: memberInsertError } = await adminClient
        .from("members")
        .insert(memberPayload)
        .select("id")
        .single();
      if (memberInsertError || !createdMember) {
        if (createdAuthUser) await adminClient.auth.admin.deleteUser(authUser.id);
        failed += 1;
        errors.push({ sourceRowNumber, message: `Création du membre impossible : ${memberInsertError?.message ?? "réponse vide"}` });
        continue;
      }
      membersCreated += 1;
      memberId = createdMember.id;
    }

    if (isNewMutualist && !temporaryCode) {
      console.error("import-mutualists: nouvelle création sans code provisoire", { sourceRowNumber, email });
    }

    try {
      await sendWelcomeEmail({
        host: smtpHost,
        port: smtpPort,
        user: smtpUser,
        password: smtpPassword,
        from: smtpFrom,
        recipient: email,
        fullName,
        phone: authPhone,
        temporaryCode,
        comment: importComment ?? undefined,
        mutuelleName: mutuelle.name,
        portalLink,
      });
    } catch (error) {
      console.error("Welcome email delivery failed", {
        message: error instanceof Error ? error.message : String(error),
        name: error instanceof Error ? error.name : undefined,
        stack: error instanceof Error ? error.stack : undefined,
      });
      failed += 1;
      if (createdAuthUser) {
        // Compte tout juste créé : on peut l'annuler sans risque.
        await adminClient.from("members").delete().eq("id", memberId);
        await adminClient.auth.admin.deleteUser(authUser.id);
        errors.push({ sourceRowNumber, message: "Compte annulé : e-mail de bienvenue non envoyé." });
      } else if (isNewMutualist) {
        // Compte Auth préexistant (mot de passe éventuellement réinitialisé) : ne jamais le supprimer.
        await adminClient.from("members").delete().eq("id", memberId);
        errors.push({ sourceRowNumber, message: "Mutualiste annulé : e-mail de bienvenue non envoyé." });
      } else {
        errors.push({ sourceRowNumber, message: "Membre mis à jour, mais e-mail de bienvenue non envoyé." });
      }
      if (existingMember) {
        membersUpdated -= 1;
        skipped -= 1;
        duplicates -= 1;
      } else {
        membersCreated -= 1;
      }
      continue;
    }
  }

  const { error: logError } = await adminClient.from("activity_log").insert({
    mutuelle_id: callerProfile.mutuelle_id,
    actor_id: userData.user.id,
    action: "mutualist_import",
    details: { linesRead, membersCreated, membersUpdated, authCreated, profilesCreated, profilesUpdated, duplicates, failed },
  });
  const result = { linesRead, created: membersCreated, membersCreated, membersUpdated, authCreated, profilesCreated, profilesUpdated, duplicates, skipped, failed, errors };
  if (logError) return jsonResponse({ ...result, warning: "Import réalisé, journalisation indisponible." });

  return jsonResponse(result);
  } catch (error) {
    console.error("import-mutualists unhandled error", {
      message: error instanceof Error ? error.message : String(error),
      name: error instanceof Error ? error.name : undefined,
      stack: error instanceof Error ? error.stack : undefined,
      code: typeof error === "object" && error !== null && "code" in error ? error.code : undefined,
      command: typeof error === "object" && error !== null && "command" in error ? error.command : undefined,
      response: typeof error === "object" && error !== null && "response" in error ? error.response : undefined,
    });
    return jsonResponse({ error: "Erreur interne du serveur." }, 500);
  }
});
