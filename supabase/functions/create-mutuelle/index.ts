import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CreateMutuelleRequest {
  name: string;
  slug: string;
  custom_link_slug: string;
  email: string;
}

async function rollbackMutuelleProvision(
  supabase: SupabaseClient,
  mutuelleId: string,
) {
  const { error: subscriptionDeleteError } = await supabase
    .from("subscriptions")
    .delete()
    .eq("mutuelle_id", mutuelleId);

  if (subscriptionDeleteError) {
    console.error("create-mutuelle subscription rollback failed", {
      message: subscriptionDeleteError.message,
    });
  }

  const { error: mutuelleDeleteError } = await supabase
    .from("mutuelles")
    .delete()
    .eq("id", mutuelleId);

  if (mutuelleDeleteError) {
    console.error("create-mutuelle mutuelle rollback failed", {
      message: mutuelleDeleteError.message,
    });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders,
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body: CreateMutuelleRequest = await req.json();

    const {
      name,
      slug,
      custom_link_slug,
      email,
    } = body;

    if (
      !name ||
      !slug ||
      !custom_link_slug ||
      !email
    ) {
      return new Response(
        JSON.stringify({
          error: "Paramètres manquants.",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Vérifier qu'aucune mutuelle n'utilise déjà ce slug
    const { data: existingSlug } = await supabase
      .from("mutuelles")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (existingSlug) {
      return new Response(
        JSON.stringify({
          error: "Ce nom de mutuelle existe déjà.",
        }),
        {
          status: 409,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Création de la mutuelle
    const {
      data: mutuelle,
      error: mutuelleError,
    } = await supabase
      .from("mutuelles")
      .insert({
        name,
        slug,
        custom_link_slug,
        contact_email: email,
        status: "trial",
      })
      .select()
      .single();

    if (mutuelleError) {
      return new Response(
        JSON.stringify({
          error: mutuelleError.message,
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }
        // Recherche de l'utilisateur Auth
        const {
          data: usersData,
          error: usersError,
        } = await supabase.auth.admin.listUsers();
    
        if (usersError) {
          return new Response(
            JSON.stringify({
              error: usersError.message,
            }),
            {
              status: 500,
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
              },
            }
          );
        }
    
        const user = usersData.users.find(
          (u) => (u.email ?? "").toLowerCase() === email.toLowerCase()
        );
    
        if (!user) {
          return new Response(
            JSON.stringify({
              error: "Utilisateur introuvable dans Auth.",
            }),
            {
              status: 404,
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
              },
            }
          );
        }
    
        // Mise à jour et vérification du profil administrateur.
        const { data: updatedProfiles, error: profileError } = await supabase
          .from("profiles")
          .update({
            mutuelle_id: mutuelle.id,
            role: "mutuelle_admin",
            is_active: true,
          })
          .eq("id", user.id)
          .select("id, mutuelle_id, role, is_active");

        const updatedProfile = updatedProfiles?.[0];
        const profileIsLinked =
          updatedProfiles?.length === 1 &&
          updatedProfile?.id === user.id &&
          updatedProfile.mutuelle_id === mutuelle.id &&
          updatedProfile.role === "mutuelle_admin" &&
          updatedProfile.is_active === true;
    
        if (profileError || !profileIsLinked) {
          console.error("create-mutuelle profile linking failed", {
            message: profileError?.message,
            updatedProfileCount: updatedProfiles?.length ?? 0,
          });
          await rollbackMutuelleProvision(supabase, mutuelle.id);

          return new Response(
            JSON.stringify({
              error: "Impossible de rattacher l'administrateur à la mutuelle.",
            }),
            {
              status: 500,
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
              },
            }
          );
        }
    
        // Création de l'abonnement d'essai
        const now = new Date();
    
        const trialEnd = new Date(now);
        trialEnd.setDate(trialEnd.getDate() + 7);
    
        const { error: subError } = await supabase
          .from("subscriptions")
          .insert({
            mutuelle_id: mutuelle.id,
    
            plan: "trial",
    
            status: "trial",
    
            started_at: now.toISOString(),
    
            trial_ends_at: trialEnd.toISOString(),
    
            current_period_start: now.toISOString(),
    
            current_period_end: trialEnd.toISOString(),
    
            grace_ends_at: trialEnd.toISOString(),
    
            auto_renew: false,
    
            amount: 0,
    
            currency: "XAF",
          });
    
        if (subError) {
          console.error("create-mutuelle subscription creation failed", {
            message: subError.message,
          });
          await rollbackMutuelleProvision(supabase, mutuelle.id);

          return new Response(
            JSON.stringify({
              error: subError.message,
            }),
            {
              status: 500,
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
              },
            }
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            message: "Mutuelle créée avec succès.",
            mutuelle,
          }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
    
      } catch (err) {
        return new Response(
          JSON.stringify({
            error: (err as Error).message,
          }),
          {
            status: 500,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }
    });
