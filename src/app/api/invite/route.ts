import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

// Création paresseuse des clients pour éviter le crash au build
function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function getSupabaseAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key);
}

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const supabaseAuth = getSupabaseAuth();

    // 1. Vérifier que l'appelant est authentifié (extraire le token Bearer)
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "");

    const { data: { user: caller }, error: authError } = await supabaseAuth.auth.getUser(token);
    if (authError || !caller) {
      return NextResponse.json({ error: "Session invalide" }, { status: 401 });
    }

    // 2. Vérifier que c'est Fénelon (admin)
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", caller.id)
      .single();

    if (!profile || profile.role !== "fenelon") {
      return NextResponse.json({ error: "Accès réservé à l'administrateur" }, { status: 403 });
    }

    // 3. Récupérer les données d'invitation
    const body = await req.json();
    const { email, role, title } = body;

    if (!email || !role) {
      return NextResponse.json({ error: "Email et rôle requis" }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    // 4. Enregistrer l'invitation dans la base
    const { error: dbError } = await supabaseAdmin
      .from("invitations")
      .upsert([{ email: cleanEmail, role, title: title || "Membre" }], { onConflict: "email" });

    if (dbError) {
      console.error("Erreur DB invitation:", dbError);
      return NextResponse.json({ error: "Erreur enregistrement invitation" }, { status: 500 });
    }

    // 5. Envoyer l'email d'invitation via Supabase Auth Admin
    const redirectTo = process.env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";

    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      cleanEmail,
      { redirectTo }
    );

    if (inviteError) {
      console.error("Erreur envoi invitation:", inviteError);
      // Si l'utilisateur existe déjà dans auth, envoyer un magic link à la place
      if (inviteError.message?.includes("already been registered") || inviteError.message?.includes("already exists")) {
        const { error: otpError } = await supabaseAdmin.auth.admin.generateLink({
          type: "magiclink",
          email: cleanEmail,
          options: { redirectTo }
        });

        if (otpError) {
          console.error("Erreur magic link:", otpError);
          return NextResponse.json({ 
            error: "Cet utilisateur existe déjà. Demandez-lui de se connecter via la page de login." 
          }, { status: 409 });
        }

        return NextResponse.json({ 
          success: true, 
          message: `Un lien de connexion a été envoyé à ${cleanEmail}` 
        });
      }

      return NextResponse.json({ error: inviteError.message }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: `Invitation envoyée avec succès à ${cleanEmail}`,
      userId: inviteData?.user?.id 
    });

  } catch (err) {
    console.error("Erreur API invite:", err);
    return NextResponse.json({ error: "Erreur serveur interne" }, { status: 500 });
  }
}
