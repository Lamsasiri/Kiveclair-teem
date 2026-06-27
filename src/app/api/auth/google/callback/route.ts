import { getOAuth2Client, encrypt } from '@/lib/google';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get('code');
    const state = searchParams.get('state'); // Contient l'ID utilisateur Supabase (UUID)

    if (!code || !state) {
      return NextResponse.json({ error: "Code ou State manquant" }, { status: 400 });
    }

    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    const accessToken = tokens.access_token;
    const refreshToken = tokens.refresh_token;
    const expiryDate = tokens.expiry_date;

    if (!accessToken || !expiryDate) {
      return NextResponse.json({ error: "Jetons d'accès invalides retournés par Google" }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();

    // Chiffrement AES-256 des tokens
    const encryptedAccess = encrypt(accessToken);
    const encryptedRefresh = refreshToken ? encrypt(refreshToken) : null;

    // Sauvegarde ou mise à jour (Upsert)
    const tokenRecord: any = {
      user_id: state,
      access_token: encryptedAccess,
      expiry_date: expiryDate
    };

    if (encryptedRefresh) {
      tokenRecord.refresh_token = encryptedRefresh;
    }

    const { error } = await supabase
      .from('google_tokens')
      .upsert(tokenRecord, { onConflict: 'user_id' });

    if (error) {
      console.error("Erreur SQL lors de l'enregistrement du token Google:", error);
      throw error;
    }

    // Rediriger vers l'espace de travail Rapport avec indicateur de succès
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";
    return NextResponse.redirect(`${appUrl}/rapport?google=connected`);
  } catch (err: any) {
    console.error("Erreur Callback Google OAuth:", err);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";
    return NextResponse.redirect(`${appUrl}/rapport?google_error=${encodeURIComponent(err.message)}`);
  }
}
