import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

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

    // 5. Générer le lien d'invitation via Supabase Auth Admin
    const redirectTo = process.env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";
    
    let actionLink = "";
    let userId = "";

    // Essayer de générer un lien d'invitation
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "invite",
      email: cleanEmail,
      options: { redirectTo }
    });

    if (linkError) {
      console.log("generateLink invite error, trying magiclink fallback:", linkError.message);
      // Si l'utilisateur existe déjà, on génère un lien de connexion (magiclink)
      const { data: magicData, error: magicError } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email: cleanEmail,
        options: { redirectTo }
      });

      if (magicError) {
        console.error("Erreur génération lien fallback:", magicError);
        return NextResponse.json({ error: magicError.message }, { status: 500 });
      }

      actionLink = magicData?.properties?.action_link || "";
      userId = magicData?.user?.id || "";
    } else {
      actionLink = linkData?.properties?.action_link || "";
      userId = linkData?.user?.id || "";
    }

    if (!actionLink) {
      return NextResponse.json({ error: "Impossible de générer le lien de connexion" }, { status: 500 });
    }

    // 6. Envoyer l'email d'invitation via Resend
    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json({ error: "Configuration Resend manquante sur le serveur." }, { status: 500 });
    }

    const resend = new Resend(resendApiKey);
    const { error: emailError } = await resend.emails.send({
      from: "Kiveclair HQ <notifications@kiveclair.com>",
      to: [cleanEmail],
      subject: "Rejoignez l'équipe Kiveclair Teem",
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #1e3a8a; margin-top: 0;">Rejoignez l'équipe Kiveclair Teem !</h2>
          <p>Bonjour,</p>
          <p>Vous avez été invité à rejoindre l'espace interne de gestion <strong>Kiveclair Teem</strong> en tant que <strong>${title || "Membre"}</strong>.</p>
          <p>Cliquez sur le bouton ci-dessous pour accepter l'invitation et vous connecter :</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${actionLink}" style="display: inline-block; background-color: #3b82f6; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Accepter l'invitation</a>
          </div>
          <p style="font-size: 0.85rem; color: #64748b;">Si le bouton ne fonctionne pas, copiez-collez le lien suivant dans votre navigateur :</p>
          <p style="font-size: 0.85rem; color: #3b82f6; word-break: break-all;">${actionLink}</p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 0.8rem; color: #94a3b8; text-align: center;">Kiveclair ASBL - Espace de direction</p>
        </div>
      `
    });

    if (emailError) {
      console.error("Erreur envoi email Resend:", emailError);
      return NextResponse.json({ error: "Erreur lors de l'envoi de l'email d'invitation." }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: `Invitation envoyée avec succès à ${cleanEmail}`,
      userId
    });

  } catch (err) {
    console.error("Erreur API invite:", err);
    return NextResponse.json({ error: "Erreur serveur interne" }, { status: 500 });
  }
}
