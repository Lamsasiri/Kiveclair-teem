import { getGoogleAuthClient } from '@/lib/google';
import { google } from 'googleapis';
import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

function getSupabaseAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key);
}

export async function GET(req: NextRequest) {
  try {
    // 1. Vérification de l'authentification Supabase
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "");
    
    const supabaseAuth = getSupabaseAuth();
    const { data: { user: caller }, error: authError } = await supabaseAuth.auth.getUser(token);

    if (authError || !caller) {
      return NextResponse.json({ error: "Session invalide" }, { status: 401 });
    }

    // 2. Récupération du client Google authentifié
    let authClient;
    try {
      authClient = await getGoogleAuthClient(caller.id);
    } catch (e: any) {
      // Retourner un statut spécifique si le compte Google n'est pas connecté
      return NextResponse.json({ error: "Google_Not_Connected", message: e.message }, { status: 200 });
    }

    const gmail = google.gmail({ version: 'v1', auth: authClient });

    // 3. Récupérer la liste des 5 derniers emails de la boîte de réception
    const listResponse = await gmail.users.messages.list({
      userId: 'me',
      q: 'label:INBOX',
      maxResults: 5
    });

    const messages = listResponse.data.messages || [];
    const emailList = [];

    // 4. Charger les détails de chaque email
    for (const msg of messages) {
      if (!msg.id) continue;
      const detail = await gmail.users.messages.get({
        userId: 'me',
        id: msg.id
      });

      const headers = detail.data.payload?.headers || [];
      const subject = headers.find(h => h.name?.toLowerCase() === 'subject')?.value || '(Sans objet)';
      const from = headers.find(h => h.name?.toLowerCase() === 'from')?.value || 'Expéditeur inconnu';
      const date = headers.find(h => h.name?.toLowerCase() === 'date')?.value || '';

      emailList.push({
        id: msg.id,
        subject,
        from,
        date,
        snippet: detail.data.snippet || ''
      });
    }

    return NextResponse.json({ success: true, messages: emailList });
  } catch (err: any) {
    console.error("Erreur API Gmail:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
