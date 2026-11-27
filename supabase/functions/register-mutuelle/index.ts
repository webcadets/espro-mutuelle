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
const trialPlanAmount = 0;
const colorPattern = /^#[0-9a-f]{6}$/i;
const logoDataPattern = /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/=]+)$/i;

type RegisterMutuelleBody = {
  full_name?: unknown;
  email?: unknown;
  name?: unknown;
  slug?: unknown;
  custom_link_slug?: unknown;
  contact_email?: unknown;
  contact_phone?: unknown;
  description?: unknown;
  primary_color?: unknown;
  secondary_color?: unknown;
  logo_data_url?: unknown;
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

function generateTemporaryCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function logDiagnosticStep(step: string, details: Record<string, unknown> = {}) {
  console.log(step, details);
}

function logDiagnosticError(step: string, error: unknown, extra: Record<string, unknown> = {}) {
  const errorObject = error instanceof Error ? error : new Error(String(error));

  console.error(step, {
    name: errorObject.name,
    message: errorObject.message,
    code: (error as { code?: unknown })?.code ?? null,
    ...extra,
  });
}

async function rollbackProvision(
  adminClient: ReturnType<typeof createClient>,
  { authUserId, createdAuthUser, mutuelleId, logoPath }: { authUserId?: string; createdAuthUser?: boolean; mutuelleId?: string; logoPath?: string },
) {
  logDiagnosticStep("REGISTER_PROVISION_ROLLBACK", {
    authUserId: authUserId ?? null,
    createdAuthUser: !!createdAuthUser,
    mutuelleId: mutuelleId ?? null,
    logoPath: logoPath ?? null,
  });

  if (logoPath) {
    const { error } = await adminClient.storage.from("mutuelle-docs").remove([logoPath]);
    if (error) console.error("register-mutuelle rollback logo failed", { message: error.message });
  }

  if (authUserId && createdAuthUser) {
    const { error } = await adminClient.auth.admin.deleteUser(authUserId);
    if (error) {
      console.error("register-mutuelle rollback auth user failed", { message: error.message });
    }
  }

  if (mutuelleId) {
    const { error: subscriptionError } = await adminClient
      .from("subscriptions")
      .delete()
      .eq("mutuelle_id", mutuelleId);

    if (subscriptionError) {
      console.error("register-mutuelle rollback subscription failed", { message: subscriptionError.message });
    }

    const { error: profileError } = await adminClient
      .from("profiles")
      .delete()
      .eq("mutuelle_id", mutuelleId);

    if (profileError) {
      console.error("register-mutuelle rollback profile failed", { message: profileError.message });
    }

    const { error: mutuelleError } = await adminClient
      .from("mutuelles")
      .delete()
      .eq("id", mutuelleId);

    if (mutuelleError) {
      console.error("register-mutuelle rollback mutuelle failed", { message: mutuelleError.message });
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    logDiagnosticStep("REGISTER_STEP_00_OPTIONS", { method: req.method });
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    logDiagnosticError("REGISTER_STEP_00_METHOD_CHECK", new Error("Method not allowed"), { method: req.method });
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  logDiagnosticStep("REGISTER_STEP_01_START", { method: req.method, hasBody: true });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const appUrl = Deno.env.get("APP_URL")?.replace(/\/$/, "") ?? "";
  const smtpHost = Deno.env.get("SMTP_HOST") ?? "";
  const smtpPort = Number(Deno.env.get("SMTP_PORT") ?? "");
  const smtpUser = Deno.env.get("SMTP_USER") ?? "";
  const smtpPassword = Deno.env.get("SMTP_PASSWORD") ?? "";
  const smtpFrom = Deno.env.get("SMTP_FROM") ?? "";

  if (!supabaseUrl || !serviceRoleKey || !appUrl || !smtpHost || smtpPort !== 465 || !smtpUser || !smtpPassword || !smtpFrom) {
    logDiagnosticError("REGISTER_STEP_01_ENV_CHECK", new Error("Configuration serveur incomplète."), {
      supabaseUrlConfigured: !!supabaseUrl,
      serviceRoleKeyConfigured: !!serviceRoleKey,
      appUrlConfigured: !!appUrl,
      smtpHostConfigured: !!smtpHost,
      smtpPortConfigured: smtpPort === 465,
      smtpUserConfigured: !!smtpUser,
      smtpPasswordConfigured: !!smtpPassword,
      smtpFromConfigured: !!smtpFrom,
    });
    return jsonResponse({ error: "Configuration serveur incomplète." }, 500);
  }

  const body = (await req.json().catch(() => ({}))) as RegisterMutuelleBody;
  const fullName = normalizeOptionalString(body.full_name);
  const email = normalizeOptionalString(body.email)?.toLocaleLowerCase() ?? null;
  const name = normalizeOptionalString(body.name);
  const slug = normalizeOptionalString(body.slug)?.toLocaleLowerCase() ?? null;
  const customLinkSlug = normalizeOptionalString(body.custom_link_slug)?.toLocaleLowerCase() ?? null;
  const contactEmail = normalizeOptionalString(body.contact_email)?.toLocaleLowerCase() ?? null;
  const contactPhone = normalizeOptionalString(body.contact_phone);
  const description = normalizeOptionalString(body.description);
  const primaryColor = normalizeOptionalString(body.primary_color) ?? '#0f766e';
  const secondaryColor = normalizeOptionalString(body.secondary_color) ?? '#0f172a';
  const logoDataUrl = normalizeOptionalString(body.logo_data_url);

  logDiagnosticStep("REGISTER_STEP_01_PARSE_BODY", {
    hasFullName: !!fullName,
    hasEmail: !!email,
    hasName: !!name,
    hasSlug: !!slug,
    hasCustomLinkSlug: !!customLinkSlug,
    hasLogo: !!logoDataUrl,
    emailDomain: email ? email.split("@")[1] ?? null : null,
    primaryColor,
    secondaryColor,
  });

  if (!fullName || !email || !name || !slug || !customLinkSlug || !emailPattern.test(email) || !colorPattern.test(primaryColor) || !colorPattern.test(secondaryColor)) {
    logDiagnosticError("REGISTER_STEP_01_VALIDATION", new Error("Données de création invalides."), {
      hasFullName: !!fullName,
      hasEmail: !!email,
      emailValid: !!email && emailPattern.test(email),
      hasName: !!name,
      hasSlug: !!slug,
      hasCustomLinkSlug: !!customLinkSlug,
      primaryColorValid: colorPattern.test(primaryColor),
      secondaryColorValid: colorPattern.test(secondaryColor),
    });
    return jsonResponse({ error: "Données de création invalides." }, 400);
  }

  if (!slugPattern.test(slug) || !slugPattern.test(customLinkSlug)) {
    logDiagnosticError("REGISTER_STEP_01_SLUG_VALIDATION", new Error("Format de slug invalide."), {
      slug,
      customLinkSlug,
    });
    return jsonResponse({ error: "Format de slug invalide." }, 400);
  }

  const logoMatch = logoDataUrl ? logoDataUrl.match(logoDataPattern) : null;
  if (logoDataUrl && !logoMatch) {
    logDiagnosticError("REGISTER_STEP_01_LOGO_VALIDATION", new Error("Format de logo invalide."), { hasLogo: !!logoDataUrl });
    return jsonResponse({ error: "Format de logo invalide." }, 400);
  }
  const logoBytes = logoMatch ? Uint8Array.from(atob(logoMatch[2]), (character) => character.charCodeAt(0)) : null;
  if (logoBytes && logoBytes.byteLength > 2 * 1024 * 1024) {
    logDiagnosticError("REGISTER_STEP_01_LOGO_SIZE", new Error("Le logo ne doit pas dépasser 2 Mo."), { sizeBytes: logoBytes.byteLength });
    return jsonResponse({ error: "Le logo ne doit pas dépasser 2 Mo." }, 400);
  }

  logDiagnosticStep("REGISTER_STEP_02_VALIDATION_OK", {
    emailDomain: email.split("@")[1] ?? null,
    slug,
    customLinkSlug,
    logoBytes: logoBytes ? logoBytes.byteLength : 0,
  });

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const [existingMutuelleBySlug, existingMutuelleByLink] = await Promise.all([
    adminClient.from("mutuelles").select("id").eq("slug", slug).maybeSingle(),
    adminClient.from("mutuelles").select("id").eq("custom_link_slug", customLinkSlug).maybeSingle(),
  ]);

  if (existingMutuelleBySlug.error) {
    logDiagnosticError("REGISTER_STEP_02_CHECK_SLUG_DB", existingMutuelleBySlug.error, { slug });
    return jsonResponse({ error: existingMutuelleBySlug.error.message }, 500);
  }

  if (existingMutuelleByLink.error) {
    logDiagnosticError("REGISTER_STEP_02_CHECK_CUSTOM_LINK_DB", existingMutuelleByLink.error, { customLinkSlug });
    return jsonResponse({ error: existingMutuelleByLink.error.message }, 500);
  }

  if (existingMutuelleBySlug.data) {
    logDiagnosticError("REGISTER_STEP_02_SLUG_ALREADY_EXISTS", new Error("Ce slug de mutuelle existe déjà."), { slug });
    return jsonResponse({ error: "Ce slug de mutuelle existe déjà." }, 409);
  }

  if (existingMutuelleByLink.data) {
    logDiagnosticError("REGISTER_STEP_02_CUSTOM_LINK_ALREADY_EXISTS", new Error("Ce lien personnalisé existe déjà."), { customLinkSlug });
    return jsonResponse({ error: "Ce lien personnalisé existe déjà." }, 409);
  }

  const { data: existingUsersData, error: listUsersError } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listUsersError) {
    logDiagnosticError("REGISTER_STEP_02_LIST_USERS", listUsersError, { emailDomain: email.split("@")[1] ?? null });
    return jsonResponse({ error: listUsersError.message }, 500);
  }

  const existingUser = existingUsersData?.users?.find(
    (user) => user.email?.toLocaleLowerCase() === email,
  );

  let createdAuthUser = false;
  let createdUserId: string | null = null;
  let mutuelleId: string | null = null;
  let logoPath: string | null = null;
  let temporaryCode: string | null = null;

  if (existingUser) {
    logDiagnosticStep("REGISTER_AUTH_EXISTING", { userId: existingUser.id, emailDomain: email.split("@")[1] ?? null });

    const { data: existingProfile, error: existingProfileError } = await adminClient
      .from("profiles")
      .select("id, role, mutuelle_id")
      .eq("id", existingUser.id)
      .maybeSingle();

    if (existingProfileError) {
      logDiagnosticError("REGISTER_STEP_02_EXISTING_PROFILE_QUERY_FAILED", existingProfileError, { userId: existingUser.id });
      return jsonResponse({ error: existingProfileError.message }, 500);
    }

    if (existingProfile && existingProfile.role === "mutuelle_admin" && existingProfile.mutuelle_id) {
      logDiagnosticError("REGISTER_DUPLICATE_ADMIN", new Error("Cette adresse e-mail est déjà utilisée. Une mutuelle a déjà été créée avec cette adresse e-mail. Veuillez utiliser une autre adresse e-mail."), {
        userId: existingUser.id,
        mutuelleId: existingProfile.mutuelle_id,
        email,
      });
      return jsonResponse({ error: "Cette adresse e-mail est déjà utilisée. Une mutuelle a déjà été créée avec cette adresse e-mail. Veuillez utiliser une autre adresse e-mail." }, 409);
    }

    if (existingProfile && existingProfile.role === "mutuelle_admin" && !existingProfile.mutuelle_id) {
      logDiagnosticError("REGISTER_DUPLICATE_ADMIN", new Error("Compte Auth existant dans un état incohérent pour l'administration."), {
        userId: existingUser.id,
        email,
      });
      return jsonResponse({ error: "Compte Auth existant dans un état incohérent pour l'administration. Merci de traiter ce cas manuellement." }, 409);
    }

    if (!existingProfile) {
      logDiagnosticError("REGISTER_DUPLICATE_ADMIN", new Error("Compte Auth existant sans profil administrateur cohérent."), {
        userId: existingUser.id,
        email,
      });
      return jsonResponse({ error: "Compte Auth existant sans profil administrateur cohérent. Merci de traiter ce cas manuellement." }, 409);
    }

    logDiagnosticError("REGISTER_DUPLICATE_ADMIN", new Error("Cette adresse e-mail est déjà utilisée. Une mutuelle a déjà été créée avec cette adresse e-mail. Veuillez utiliser une autre adresse e-mail."), {
      userId: existingUser.id,
      email,
    });
    return jsonResponse({ error: "Cette adresse e-mail est déjà utilisée. Une mutuelle a déjà été créée avec cette adresse e-mail. Veuillez utiliser une autre adresse e-mail." }, 409);
  } else {
    temporaryCode = generateTemporaryCode();
    logDiagnosticStep("REGISTER_AUTH_NEW", { emailDomain: email.split("@")[1] ?? null });

    const { data: createdUser, error: createUserError } = await adminClient.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: "mutuelle_admin" },
    });

    if (createUserError || !createdUser?.user) {
      logDiagnosticError("REGISTER_STEP_03_AUTH_CREATE_FAILED", createUserError ?? new Error("createdUser absent"), {
        hasCreatedUser: !!createdUser?.user,
      });
      console.error("register-mutuelle user creation failed", { message: createUserError?.message });
      return jsonResponse({ error: "Impossible de créer le compte administrateur." }, 500);
    }

    createdAuthUser = true;
    createdUserId = createdUser.user.id;
    logDiagnosticStep("REGISTER_STEP_03_AUTH_CREATED", { userIdCreated: !!createdUserId, createdAuthUser });
  }

  try {

    logDiagnosticStep("REGISTER_STEP_04_MUTUELLE_CREATE_BEFORE", {
      slug,
      customLinkSlug,
      contactEmailProvided: !!contactEmail,
      hasLogo: !!logoBytes,
    });
    const { data: mutuelle, error: mutuelleError } = await adminClient
      .from("mutuelles")
      .insert({
        name,
        slug,
        custom_link_slug: customLinkSlug,
        contact_email: contactEmail ?? email,
        contact_phone: contactPhone,
        description,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        logo_url: null,
        status: "trial",
      })
      .select("id")
      .single();

    if (mutuelleError || !mutuelle) {
      logDiagnosticError("REGISTER_STEP_04_MUTUELLE_CREATE_FAILED", mutuelleError ?? new Error("mutuelle absent"), {
        slug,
        customLinkSlug,
      });
      console.error("register-mutuelle mutuelle creation failed", { message: mutuelleError?.message ?? "unknown" });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: undefined });
      return jsonResponse({ error: "La création de votre mutuelle a échoué." }, 500);
    }

    mutuelleId = mutuelle.id;
    logDiagnosticStep("REGISTER_STEP_04_MUTUELLE_CREATED", { mutuelleId: mutuelle.id, slug, customLinkSlug });

    if (logoBytes && logoMatch) {
      const extension = logoMatch[1].split('/')[1] === 'jpeg' ? 'jpg' : logoMatch[1].split('/')[1];
      logoPath = `${mutuelle.id}/branding/logo.${extension}`;
      logDiagnosticStep("REGISTER_STEP_05_LOGO_UPLOAD_BEFORE", { logoPath, contentType: logoMatch[1], sizeBytes: logoBytes.byteLength });
      const { error: uploadError } = await adminClient.storage.from('mutuelle-docs').upload(logoPath, logoBytes, {
        contentType: logoMatch[1],
        upsert: false,
      });
      if (uploadError) {
        logDiagnosticError("REGISTER_STEP_05_LOGO_UPLOAD_FAILED", uploadError, { logoPath, sizeBytes: logoBytes.byteLength });
        console.error("register-mutuelle logo upload failed", { message: uploadError.message });
        await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
        return jsonResponse({ error: "Stockage du logo impossible." }, 500);
      }

      const { error: logoUpdateError } = await adminClient.from('mutuelles').update({ logo_url: logoPath }).eq('id', mutuelle.id);
      if (logoUpdateError) {
        logDiagnosticError("REGISTER_STEP_05_LOGO_UPDATE_FAILED", logoUpdateError, { logoPath, mutuelleId: mutuelle.id });
        await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
        return jsonResponse({ error: "Enregistrement du logo impossible." }, 500);
      }
      logDiagnosticStep("REGISTER_STEP_05_LOGO_OK", { logoPath, mutuelleId: mutuelle.id });
    }

    logDiagnosticStep("REGISTER_STEP_06_PROFILE_CREATE_BEFORE", { mutuelleId: mutuelle.id, userId: createdUserId });
    const { error: profileError } = await adminClient.from("profiles").upsert({
      id: createdUserId,
      full_name: fullName,
      role: "mutuelle_admin",
      mutuelle_id: mutuelle.id,
      is_active: true,
    }, { onConflict: "id" });

    if (profileError) {
      logDiagnosticError("REGISTER_STEP_06_PROFILE_CREATE_FAILED", profileError, { mutuelleId: mutuelle.id, userId: createdUserId });
      console.error("register-mutuelle profile upsert failed", { message: profileError.message });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "Le rattachement de votre profil a échoué." }, 500);
    }
    logDiagnosticStep("REGISTER_STEP_06_PROFILE_CREATED", { mutuelleId: mutuelle.id, userId: createdUserId });

    const now = new Date();
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + trialDurationDays);

    logDiagnosticStep("REGISTER_STEP_07_SUBSCRIPTION_CREATE_BEFORE", { mutuelleId: mutuelle.id, trialEndsAt: trialEnd.toISOString() });
    const { error: subscriptionError } = await adminClient.from("subscriptions").insert({
      mutuelle_id: mutuelle.id,
      plan: "trial",
      status: "trial",
      started_at: now.toISOString(),
      trial_ends_at: trialEnd.toISOString(),
      current_period_start: now.toISOString(),
      current_period_end: trialEnd.toISOString(),
      grace_ends_at: trialEnd.toISOString(),
      auto_renew: false,
      amount: trialPlanAmount,
      currency: "XAF",
    });

    if (subscriptionError) {
      logDiagnosticError("REGISTER_STEP_07_SUBSCRIPTION_CREATE_FAILED", subscriptionError, { mutuelleId: mutuelle.id });
      console.error("register-mutuelle subscription creation failed", { message: subscriptionError.message });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "La création de votre essai a échoué." }, 500);
    }
    logDiagnosticStep("REGISTER_STEP_07_SUBSCRIPTION_CREATED", { mutuelleId: mutuelle.id, status: "trial" });

    const { data: finalProfile, error: finalProfileError } = await adminClient
      .from("profiles")
      .select("id, role, mutuelle_id, is_active")
      .eq("id", createdUserId)
      .maybeSingle();

    if (finalProfileError) {
      logDiagnosticError("REGISTER_STEP_08_FINAL_PROFILE_CHECK_FAILED", finalProfileError, { userId: createdUserId });
      console.error("register-mutuelle final profile check failed", { message: finalProfileError.message });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "Vérification finale du profil impossible." }, 500);
    }

    const { data: finalSubscription, error: finalSubscriptionError } = await adminClient
      .from("subscriptions")
      .select("mutuelle_id, status")
      .eq("mutuelle_id", mutuelle.id)
      .maybeSingle();

    if (finalSubscriptionError) {
      logDiagnosticError("REGISTER_STEP_08_FINAL_SUBSCRIPTION_CHECK_FAILED", finalSubscriptionError, { mutuelleId: mutuelle.id });
      console.error("register-mutuelle final subscription check failed", { message: finalSubscriptionError.message });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "Vérification finale de l’abonnement impossible." }, 500);
    }

    const profileIsValid =
      finalProfile?.id === createdUserId &&
      finalProfile.role === "mutuelle_admin" &&
      finalProfile.mutuelle_id === mutuelle.id &&
      finalProfile.is_active === true;

    const subscriptionIsValid =
      finalSubscription?.mutuelle_id === mutuelle.id &&
      finalSubscription.status === "trial";

    if (!profileIsValid || !subscriptionIsValid) {
      logDiagnosticError("REGISTER_STEP_08_INVARIANTS_FAILED", new Error("La vérification finale de la création a échoué."), {
        profileIsValid,
        subscriptionIsValid,
        mutuelleId: mutuelle.id,
        userId: createdUserId,
      });
      console.error("register-mutuelle invariant check failed", {
        createdUserId,
        mutuelleId: mutuelle.id,
        profile: finalProfile,
        subscription: finalSubscription,
      });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "La vérification finale de la création a échoué." }, 500);
    }

    logDiagnosticStep("REGISTER_STEP_08_INVARIANTS_OK", {
      profileIsValid,
      subscriptionIsValid,
      mutuelleId: mutuelle.id,
      userId: createdUserId,
    });

    logDiagnosticStep("REGISTER_STEP_09_LINK_GENERATE_BEFORE", { emailDomain: email.split("@")[1] ?? null, appUrlConfigured: !!appUrl });
    const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo: `${appUrl}/activate-account` },
    });
    if (linkError || !linkData.properties?.action_link) {
      logDiagnosticError("REGISTER_STEP_09_LINK_GENERATE_FAILED", linkError ?? new Error("action_link absent"), {
        mutuelleId: mutuelle.id,
        userId: createdUserId,
      });
      console.error("register-mutuelle link generation failed", { message: linkError?.message });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "Génération du lien d’activation impossible." }, 500);
    }
    logDiagnosticStep("REGISTER_STEP_09_LINK_GENERATED", {
      mutuelleId: mutuelle.id,
      hasActionLink: !!linkData.properties?.action_link,
    });

    try {
      logDiagnosticStep("REGISTER_STEP_10_EMAIL_SEND_BEFORE", {
        recipientDomain: email.split("@")[1] ?? null,
        recipientConfigured: !!email,
        smtpHostConfigured: !!smtpHost,
      });
      await sendWelcomeEmail({
        host: smtpHost,
        port: smtpPort,
        user: smtpUser,
        password: smtpPassword,
        from: smtpFrom,
        recipient: email,
        fullName,
        mutuelleName: name,
        portalLink: `${appUrl}/m/${customLinkSlug}`,
        trialDays: trialDurationDays,
        temporaryCode: temporaryCode ?? undefined,
        ctaText: "Activer mon compte",
        ctaLink: linkData.properties.action_link,
      });
      logDiagnosticStep("REGISTER_STEP_10_EMAIL_SENT", {
        recipientDomain: email.split("@")[1] ?? null,
        mutuelleId: mutuelle.id,
      });
    } catch (emailError) {
      logDiagnosticError("REGISTER_STEP_10_EMAIL_SEND_FAILED", emailError, {
        recipientDomain: email.split("@")[1] ?? null,
        mutuelleId: mutuelle.id,
      });
      console.error("register-mutuelle welcome email delivery failed", {
        message: emailError instanceof Error ? emailError.message : String(emailError),
      });
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelle.id, logoPath: logoPath ?? undefined });
      return jsonResponse({ error: "Envoi de l’e-mail d’activation impossible." }, 500);
    }

    logDiagnosticStep("REGISTER_PROVISION_SUCCESS", {
      mutuelleId: mutuelle.id,
      userId: createdUserId,
      createdAuthUser,
    });

    logDiagnosticStep("REGISTER_STEP_11_SUCCESS", {
      mutuelleId: mutuelle.id,
      userId: createdUserId,
    });

    return jsonResponse({
      ok: true,
      message: "Votre mutuelle a été créée. Un e-mail d'activation a été envoyé à votre adresse. Cliquez sur le lien reçu pour activer votre compte et définir votre mot de passe.",
    }, 200);
  } catch (error) {
    logDiagnosticError("REGISTER_STEP_99_CATCH", error, {
      createdUserId,
      mutuelleId,
      logoPath,
      step: "unhandled_error",
    });
    console.error("register-mutuelle unhandled error", {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    if (createdUserId) {
      await rollbackProvision(adminClient, { authUserId: createdUserId, createdAuthUser, mutuelleId: mutuelleId ?? undefined, logoPath: logoPath ?? undefined });
    }

    return jsonResponse({ error: "La création de votre espace a échoué." }, 500);
  }
});
