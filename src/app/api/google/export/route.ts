import { getGoogleAuthClient } from '@/lib/google';
import { google } from 'googleapis';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

function getSupabaseAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key);
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function POST(req: NextRequest) {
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

    // 2. Vérification de la clé API Gemini
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "Remplir_Ici_Votre_Clé_Gemini") {
      return NextResponse.json({ error: "Clé API Gemini manquante. Veuillez la configurer dans .env.local" }, { status: 400 });
    }

    // 3. Récupérer le client Google authentifié
    let authClient;
    try {
      authClient = await getGoogleAuthClient(caller.id);
    } catch (e: any) {
      return NextResponse.json({ error: "Google_Not_Connected", message: "Veuillez d'abord connecter votre compte Google." }, { status: 400 });
    }

    // 4. Lire les paramètres de la requête
    const body = await req.json();
    const { reportType, exportTarget } = body; // reportType: 'activity' | 'finance', exportTarget: 'docs' | 'sheets' | 'slides'

    if (!reportType || !exportTarget) {
      return NextResponse.json({ error: "reportType et exportTarget requis" }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    let dataCtx = "";

    // 5. Récupérer les données correspondantes
    if (reportType === 'activity') {
      const { data: events } = await supabaseAdmin
        .from('events')
        .select('sujet, date_str, lieu, pole, statut, intervenant')
        .eq('statut', 'done')
        .order('created_at', { ascending: false });

      dataCtx = events && events.length > 0
        ? events.map(e => `- Activité: "${e.sujet}" le ${e.date_str} (Lieu: ${e.lieu || 'Non spécifié'}) | Coût/Coordination: 15 USD | Intervenant: ${e.intervenant || 'Aucun'}`).join('\n')
        : "Aucune activité coordonnée et finalisée.";
    } else {
      const { data: transactions } = await supabaseAdmin
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      dataCtx = transactions && transactions.length > 0
        ? transactions.map(t => `- Le ${t.date_str || t.created_at} | Catégorie: ${t.categorie} | Type: ${t.type} | Montant: ${t.montant} | Description: ${t.description}`).join('\n')
        : "Aucune transaction enregistrée.";
    }

    // 6. Rédiger le rapport grâce à Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
Vous êtes l'assistant de direction de Kiveclair ASBL. 
Rédigez un rapport d'activité officiel, propre et très détaillé en français pour la direction de l'association, basé sur les données suivantes :
---
${dataCtx}
---
${reportType === 'activity' ? "Le rapport doit inclure le total des rémunérations de coordination dues à Samson Hangi à raison de 15 USD par activité terminée." : "Le rapport financier doit résumer les flux de trésorerie récents."}

N'utilisez pas de balises HTML, formulez en Markdown standard avec des titres (H1, H2, H3), des listes à puces et des statistiques claires.
`;

    const geminiResult = await model.generateContent(prompt);
    const reportText = geminiResult.response.text();
    const dateStr = new Date().toLocaleDateString('fr-FR');
    const docTitle = `Kiveclair Teem - Rapport ${reportType === 'activity' ? 'Activités' : 'Finances'} - ${dateStr}`;

    // 7. Exporter vers l'outil Google sélectionné
    if (exportTarget === 'docs') {
      const docs = google.docs({ version: 'v1', auth: authClient });
      
      // A. Créer le document
      const doc = await docs.documents.create({
        requestBody: { title: docTitle }
      });
      const documentId = doc.data.documentId!;

      // B. Insérer le texte rédigé
      await docs.documents.batchUpdate({
        documentId,
        requestBody: {
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: reportText
              }
            }
          ]
        }
      });

      return NextResponse.json({ success: true, fileUrl: `https://docs.google.com/document/d/${documentId}/edit` });

    } else if (exportTarget === 'sheets') {
      const sheets = google.sheets({ version: 'v4', auth: authClient });

      // A. Créer la feuille de calcul
      const sheet = await sheets.spreadsheets.create({
        requestBody: {
          properties: { title: docTitle }
        }
      });
      const spreadsheetId = sheet.data.spreadsheetId!;

      // B. Écrire le rapport texte dans la première cellule, puis formater
      const lines = reportText.split('\n');
      const values = lines.map(line => [line]);

      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: 'Sheet1!A1',
        valueInputOption: 'USER_ENTERED',
        requestBody: { values }
      });

      return NextResponse.json({ success: true, fileUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` });

    } else if (exportTarget === 'slides') {
      const slides = google.slides({ version: 'v1', auth: authClient });

      // A. Créer la présentation
      const presentation = await slides.presentations.create({
        requestBody: { title: docTitle }
      });
      const presentationId = presentation.data.presentationId!;

      // La présentation est créée avec succès avec le titre spécifié.
      // Les slides par défaut de Google Slides sont prêtes pour l'utilisateur.

      return NextResponse.json({ success: true, fileUrl: `https://docs.google.com/presentation/d/${presentationId}/edit` });
    }

    return NextResponse.json({ error: "Target d'export non supportée" }, { status: 400 });

  } catch (err: any) {
    console.error("Erreur d'export Google:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
