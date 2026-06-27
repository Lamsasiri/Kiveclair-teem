import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Clé API Resend manquante");
  return new Resend(apiKey);
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function POST(req: Request) {
  try {
    const { email, bypassCode } = await req.json();
    if (!email) {
      return NextResponse.json({ error: "Email requis" }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const supabaseAdmin = getSupabaseAdmin();

    // 1. Générer le lien via Supabase Auth Admin
    const redirectTo = process.env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";

    const { data, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: cleanEmail,
      options: {
        redirectTo: redirectTo
      }
    });

    if (linkError) {
      console.error("Erreur génération lien:", linkError);
      return NextResponse.json({ error: linkError.message }, { status: 400 });
    }

    if (!data || !data.properties || !data.properties.action_link) {
      return NextResponse.json({ error: "Impossible de générer le lien de connexion" }, { status: 500 });
    }

    const loginLink = data.properties.action_link;

    // 2. Si le code de secours est correct, bypasser l'envoi d'e-mail et renvoyer directement le lien
    const envBypassCode = process.env.BYPASS_CODE || "KiveclairHQ2026!";
    if (bypassCode && bypassCode.trim() === envBypassCode) {
      return NextResponse.json({ success: true, redirectUrl: loginLink });
    }

    // 3. Envoyer le mail via Resend
    const resend = getResend();
    const { error: emailError } = await resend.emails.send({
      from: 'Kiveclair HQ <notifications@teem.kiveclair.com>',
      to: [cleanEmail],
      subject: '🔑 Votre lien de connexion Kiveclair Teem',
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <img src="https://teem.kiveclair.com/logo.png" alt="Kiveclair Logo" style="height: 50px; width: auto;" />
          </div>
          <h2 style="color: #0f172a; margin-top: 0; text-align: center;">Connexion à Kiveclair Teem</h2>
          <p style="color: #64748b; font-size: 16px; line-height: 1.6; text-align: center;">
            Cliquez sur le bouton ci-dessous pour vous connecter instantanément à votre espace de travail.
          </p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${loginLink}" style="display: inline-block; background-color: #f59e0b; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px; box-shadow: 0 4px 6px rgba(245, 158, 11, 0.25);">Se connecter maintenant</a>
          </div>
          <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 30px;">
            Ce lien est valable pendant 1 heure. Si vous n'avez pas demandé ce lien, vous pouvez ignorer cet e-mail.
          </p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 30px 0;" />
          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            Kiveclair ASBL • Kiveclair HQ
          </p>
        </div>
      `
    });

    if (emailError) {
      console.error("Erreur envoi email Resend:", emailError);
      return NextResponse.json({ error: `Erreur Resend : ${emailError.message}` }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "Lien de connexion envoyé via Resend !" });

  } catch (error: any) {
    console.error("Erreur API auth:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
