import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface BootstrapBody {
  email?: string;
  password?: string;
  fullName?: string;
  username?: string;
}

const SUPER_ADMIN_EMAIL = "courtierlazarus@gmail.com";
const SUPER_ADMIN_USERNAME = "admin";
const SUPER_ADMIN_PASSWORD = "Cadets 2016-*";
const SUPER_ADMIN_FULLNAME = "Super Administrateur Espro";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json().catch(() => ({}))) as BootstrapBody;

    const email = (body.email ?? SUPER_ADMIN_EMAIL).toString().trim().toLowerCase();
    const password = (body.password ?? SUPER_ADMIN_PASSWORD).toString();
    const fullName = (body.fullName ?? SUPER_ADMIN_FULLNAME).toString();
    const username = (body.username ?? SUPER_ADMIN_USERNAME).toString().trim().toLowerCase();

    if (email !== SUPER_ADMIN_EMAIL) {
      return new Response(
        JSON.stringify({ error: "Cet endpoint ne peut gérer que le super administrateur prédéfini." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Look up the user by email via admin API
    const { data: listData, error: listErr } = await supabase.auth.admin.listUsers();
    const existingUser = listData?.users?.find(
      (x) => (x.email ?? "").toLowerCase() === email,
    );

    if (existingUser) {
      // User exists — reset the password via the admin API so Supabase's auth
      // service recognizes it. The SQL-inserted crypt() hash is not verified by
      // GoTrue; updateUserById writes a compatible hash.
      const { error: updateErr } = await supabase.auth.admin.updateUserById(
        existingUser.id,
        {
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName, role: "super_admin", username },
        },
      );
      if (updateErr) {
        return new Response(
          JSON.stringify({ error: "Réinitialisation du mot de passe échouée: " + updateErr.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Ensure the profile is super_admin
      await supabase.from("profiles").upsert({
        id: existingUser.id,
        role: "super_admin",
        full_name: fullName,
        is_active: true,
      });

      return new Response(
        JSON.stringify({
          ok: true,
          message: "Mot de passe du super administrateur réinitialisé avec succès.",
          email,
          username,
          reset: true,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // User does not exist — create via admin API
    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: "super_admin", username },
    });

    if (createErr) {
      return new Response(
        JSON.stringify({ error: createErr.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (created.user) {
      await supabase.from("profiles").upsert({
        id: created.user.id,
        role: "super_admin",
        full_name: fullName,
        is_active: true,
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: "Super administrateur créé avec succès.",
        email,
        username,
        created: true,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
