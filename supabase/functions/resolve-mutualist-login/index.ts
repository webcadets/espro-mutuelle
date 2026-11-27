import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const phonePattern = /^\+?[1-9]\d{7,14}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Generic response used whenever no match is found, to avoid account enumeration.
const NOT_FOUND_RESPONSE = { error: "Identifiant ou code provisoire incorrect." };

function normalizePhone(value: string) {
  return value.replace(/[\s.-]/g, "");
}

function normalizePhoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Configuration serveur incomplète." }, 500);
  }

  const body = await req.json().catch(() => ({})) as { slug?: unknown; identifier?: unknown };
  const slug = String(body.slug ?? "").trim().toLocaleLowerCase();
  const identifierRaw = String(body.identifier ?? "").trim();
  if (!slug || !identifierRaw) return jsonResponse(NOT_FOUND_RESPONSE, 400);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // L'identifiant e-mail n'a pas besoin de résolution : le frontend doit l'utiliser directement.
  if (emailPattern.test(identifierRaw)) {
    return jsonResponse({ email: identifierRaw.toLocaleLowerCase() });
  }

  const phone = normalizePhone(identifierRaw);
  if (!phonePattern.test(phone)) return jsonResponse(NOT_FOUND_RESPONSE, 400);
  const phoneDigits = normalizePhoneDigits(phone);

  const { data: mutuelle, error: mutuelleError } = await adminClient
    .from("mutuelles")
    .select("id")
    .eq("custom_link_slug", slug)
    .maybeSingle();
  if (mutuelleError || !mutuelle) return jsonResponse(NOT_FOUND_RESPONSE, 404);

  // Recherche strictement scoped à cette mutuelle : un mutualiste d'une autre mutuelle
  // ne doit jamais pouvoir être résolu via ce slug.
  const { data: profiles, error: profilesError } = await adminClient
    .from("profiles")
    .select("id, phone")
    .eq("mutuelle_id", mutuelle.id)
    .eq("role", "mutualist")
    .eq("is_active", true);
  if (profilesError) return jsonResponse(NOT_FOUND_RESPONSE, 404);

  const matchedProfile = (profiles ?? []).find(
    (candidate) => normalizePhoneDigits(String(candidate.phone ?? "")) === phoneDigits,
  );
  if (!matchedProfile) return jsonResponse(NOT_FOUND_RESPONSE, 404);

  const { data: userData, error: userError } = await adminClient.auth.admin.getUserById(matchedProfile.id);
  if (userError || !userData.user?.email) return jsonResponse(NOT_FOUND_RESPONSE, 404);

  return jsonResponse({ email: userData.user.email });
});
