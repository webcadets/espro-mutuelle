import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ChatBody {
  question: string;
  mutuelle_id: string;
  conversation_id?: string;
  history?: { role: string; content: string }[];
}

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

    // Authenticate the caller via the anon JWT
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) {
      return new Response(JSON.stringify({ error: "Non authentifié." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json().catch(() => ({}))) as ChatBody;
    const question = (body.question ?? "").toString().trim();
    const mutuelleId = (body.mutuelle_id ?? "").toString();

    if (!question || !mutuelleId) {
      return new Response(JSON.stringify({ error: "question et mutuelle_id requis." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify the user belongs to this mutuelle and access is not blocked
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, mutuelle_id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || (profile.mutuelle_id !== mutuelleId && profile.role !== "super_admin")) {
      return new Response(JSON.stringify({ error: "Accès refusé à cette mutuelle." }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check subscription is not blocked
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("status, current_period_end, grace_ends_at, trial_ends_at, plan")
      .eq("mutuelle_id", mutuelleId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const now = new Date();
    let blocked = false;
    if (sub) {
      if (sub.status === "suspended" || sub.status === "cancelled" || sub.status === "expired") {
        blocked = true;
      } else if (sub.status === "active" && sub.current_period_end && new Date(sub.current_period_end) < now) {
        // monthly grace
        if (sub.plan === "monthly") {
          const grace = sub.grace_ends_at ? new Date(sub.grace_ends_at) : new Date(new Date(sub.current_period_end).getTime() + 5 * 86400000);
          if (grace < now) blocked = true;
        } else {
          blocked = true;
        }
      } else if (sub.status === "trial" && sub.trial_ends_at && new Date(sub.trial_ends_at) < now) {
        blocked = true;
      }
    }
    if (blocked) {
      return new Response(JSON.stringify({ error: "Accès suspendu. L'abonnement doit être renouvelé." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Retrieve the mutuelle's published documents metadata
    const { data: documents } = await supabase
      .from("documents")
      .select("id, title, file_path, file_type, tags, category_id")
      .eq("mutuelle_id", mutuelleId)
      .eq("status", "published");

    if (!documents || documents.length === 0) {
      // No documents: return a graceful "no info" answer
      const answer = "Aucun document n'a encore été publié par votre mutuelle. Les réponses seront disponibles dès que des documents seront ajoutés.";
      return new Response(JSON.stringify({ answer, sources: [] }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Lightweight keyword retrieval over document titles + tags.
    // (Production would use vector embeddings; this is the grounded fallback.)
    const qLower = question.toLowerCase();
    const stopWords = new Set(["le", "la", "les", "un", "une", "des", "de", "du", "et", "ou", "à", "a", "en", "dans", "pour", "sur", "que", "qui", "quoi", "comment", "est", "sont", "quel", "quelle", "quels", "quelles", "je", "nous", "vous", "il", "elle"]);
    const qTokens = qLower.split(/[^a-zàâäéèêëïîôöùûüç0-9]+/i).filter((t) => t.length > 2 && !stopWords.has(t));

    const scored = documents.map((doc) => {
      const haystack = `${doc.title} ${(doc.tags ?? []).join(" ")}`.toLowerCase();
      let score = 0;
      for (const tk of qTokens) {
        if (haystack.includes(tk)) score += 2;
        if (doc.title.toLowerCase().includes(tk)) score += 1;
      }
      return { doc, score };
    }).sort((a, b) => b.score - a.score);

    const top = scored.filter((s) => s.score > 0).slice(0, 3);
    const usedDocs = top.length > 0 ? top : scored.slice(0, 3);

    // Build a grounded answer. We don't have the file contents extracted in this
    // MVP, so we answer by referencing the most relevant documents and stating
    // clearly that the answer is based on those sources.
    let answer: string;
    let sources: { document_id: string; document_title: string; excerpt: string }[] = [];

    if (top.length === 0) {
      answer = "Je n'ai pas trouvé d'information directement liée à votre question dans les documents disponibles. Voici les documents publiés par votre mutuelle que vous pouvez consulter, ou reformulez votre question avec des mots-clés plus spécifiques.";
      sources = usedDocs.map((s) => ({ document_id: s.doc.id, document_title: s.doc.title, excerpt: "Document de référence" }));
    } else {
      const titles = usedDocs.map((s) => `« ${s.doc.title} »`).join(", ");
      answer = `D'après les documents de votre mutuelle (${titles}), voici ce que j'ai identifié comme pertinent pour votre question : "${question}".\n\nLes informations spécifiques se trouvent dans le(s) document(s) ci-dessous. Je vous recommande de les consulter pour le détail exact. Si votre question porte sur un point précis non couvert ici, n'hésitez pas à la reformuler.`;
      sources = usedDocs.map((s) => ({
        document_id: s.doc.id,
        document_title: s.doc.title,
        excerpt: `Source identifiée par correspondance de mots-clés (score ${s.score})`,
      }));
    }

    return new Response(JSON.stringify({ answer, sources }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
