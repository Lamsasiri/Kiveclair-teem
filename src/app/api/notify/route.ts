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
    const { type, data } = await req.json();

    if (type === 'task_assigned') {
      const { titre, responsable, detail, deadline, assigne_par } = data;

      // 1. Trouver l'email du responsable
      const { data: profile, error: profileError } = await getSupabaseAdmin()
        .from('profiles')
        .select('email, name')
        .eq('name', responsable)
        .single();

      if (profileError || !profile) {
        console.error("Profil non trouvé pour:", responsable, profileError);
        return NextResponse.json({ error: "Responsable non trouvé" }, { status: 404 });
      }

      // 2. Envoyer l'email
      const { data: emailData, error: emailError } = await getResend().emails.send({
        from: 'Kiveclair HQ <notifications@teem.kiveclair.com>',
        to: [profile.email],
        subject: `🚀 Nouvelle tâche : ${titre}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">Salut ${profile.name} !</h2>
            <p style="color: #64748b; font-size: 16px; line-height: 1.6;">
              Une nouvelle tâche vient de vous être assignée par <strong>${assigne_par}</strong>.
            </p>
            <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #0f172a;">${titre}</h3>
              <p style="color: #475569; font-size: 14px;">${detail || 'Pas de description supplémentaire.'}</p>
              <p style="margin-bottom: 0; font-weight: bold; color: #f59e0b;">📅 Échéance : ${deadline || 'À définir'}</p>
            </div>
            <a href="https://teem.kiveclair.com/taches" style="display: inline-block; background-color: #0f172a; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">Voir sur le Dashboard</a>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 30px 0;" />
            <p style="color: #94a3b8; font-size: 12px; text-align: center;">
              Kiveclair ASBL — Kiveclair HQ Notifications
            </p>
          </div>
        `,
      });

      if (emailError) {
        console.error("Erreur Resend:", emailError);
        return NextResponse.json({ error: emailError.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, emailData });
    }

    if (type === 'new_idea') {
      const { titre, description, auteur } = data;

      // 1. Récupérer tous les emails de l'équipe
      const { data: team, error: teamError } = await getSupabaseAdmin()
        .from('profiles')
        .select('email')
        .neq('role', 'inconnu');

      if (teamError || !team) {
        return NextResponse.json({ error: "Équipe non trouvée" }, { status: 404 });
      }

      const emails = team.map(p => p.email);

      // 2. Envoyer l'email groupé
      const { data: emailData, error: emailError } = await getResend().emails.send({
        from: 'Kiveclair HQ <notifications@teem.kiveclair.com>',
        to: emails,
        subject: `💡 Nouvelle idée : ${titre}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">Une nouvelle proposition vient de tomber !</h2>
            <p style="color: #64748b; font-size: 16px; line-height: 1.6;">
              <strong>${auteur}</strong> vient de poster une nouvelle idée dans la boîte à idées.
            </p>
            <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #0f172a;">${titre}</h3>
              <p style="color: #475569; font-size: 14px;">${description}</p>
            </div>
            <p style="color: #64748b; font-size: 14px;">Qu'en pensez-vous ? Venez en discuter sur le dashboard.</p>
            <a href="https://teem.kiveclair.com/boite-a-idees" style="display: inline-block; background-color: #f59e0b; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">Ouvrir la Boîte à Idées</a>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 30px 0;" />
            <p style="color: #94a3b8; font-size: 12px; text-align: center;">
              Kiveclair ASBL — Kiveclair HQ Notifications
            </p>
          </div>
        `,
      });

      if (emailError) {
        return NextResponse.json({ error: emailError.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, emailData });
    }

    return NextResponse.json({ error: "Type de notification inconnu" }, { status: 400 });

  } catch (error: any) {
    console.error("Erreur API Notify:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
