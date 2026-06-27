import { getOAuth2Client } from '@/lib/google';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    
    if (!userId) {
      return NextResponse.json({ error: "userId requis pour associer le compte Google" }, { status: 400 });
    }

    const oauth2Client = getOAuth2Client();

    // Utilisation du paramètre 'state' de OAuth pour transmettre l'UUID de l'utilisateur Supabase au callback
    const state = userId;

    const scopes = [
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/documents',
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/presentations'
    ];

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent', // Force l'envoi du refresh_token à chaque reconnexion
      scope: scopes,
      state: state
    });

    return NextResponse.redirect(authUrl);
  } catch (err: any) {
    console.error("Erreur d'initialisation Google Auth:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
