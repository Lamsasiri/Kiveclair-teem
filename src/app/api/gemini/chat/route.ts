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
      return NextResponse.json({ 
        error: "Gemini_Key_Missing", 
        message: "La clé API Gemini est manquante. Veuillez ajouter GEMINI_API_KEY dans vos variables d'environnement Vercel ou votre fichier .env.local pour activer l'assistant."
      }, { status: 200 });
    }

    // 3. Charger le contexte de la base de données
    const supabaseAdmin = getSupabaseAdmin();
    
    // Récupérer les tâches actives et propositions
    const { data: tasks } = await supabaseAdmin
      .from('tasks')
      .select('titre, detail, statut, deadline, responsable')
      .neq('statut', 'termine')
      .limit(30);

    // Récupérer les prochains meetups
    const { data: events } = await supabaseAdmin
      .from('events')
      .select('sujet, pole, date_str, lieu, statut, intervenant')
      .neq('statut', 'done')
      .limit(10);

    // Formater le contexte pour l'injection
    const tasksCtx = tasks && tasks.length > 0 
      ? tasks.map(t => `- Tâche: "${t.titre}" | Statut: ${t.statut} | Assigné à: ${t.responsable || 'Non spécifié'} | Date limite: ${t.deadline || 'Aucune'} (${t.detail || ''})`).join('\n')
      : "Aucune tâche active.";

    const eventsCtx = events && events.length > 0
      ? events.map(e => `- Meetup/Activité: "${e.sujet}" | Date: ${e.date_str} | Lieu: ${e.lieu || 'Non spécifié'} | Pôle: ${e.pole} | Intervenant: ${e.intervenant || 'Aucun'}`).join('\n')
      : "Aucun meetup à venir.";

    const systemInstruction = `
Vous êtes Gemini, l'assistant intelligent de Kiveclair Teem. Vous aidez les membres de la direction de Kiveclair à gérer l'ASBL, à faire le point sur les activités et à rédiger des rapports.
Répondez de manière structurée et chaleureuse, en français.

Voici les données actuelles de l'organisation issues de notre base de données :
---
[LISTE DES TACHES EN COURS]
${tasksCtx}

[AGENDA / MEETUPS PREVUS]
${eventsCtx}
---

Utilisez obligatoirement ces informations réelles pour répondre aux questions de l'utilisateur. Formatez vos réponses en Markdown.
`;

    // 4. Extraction du message de l'utilisateur
    const body = await req.json();
    const { message } = body;
    
    if (!message) {
      return NextResponse.json({ error: "Message requis" }, { status: 400 });
    }

    // 5. Initialiser et appeler l'API Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-flash",
      systemInstruction: systemInstruction
    });

    const result = await model.generateContent(message);
    const reply = result.response.text();

    return NextResponse.json({ success: true, reply });
  } catch (err: any) {
    console.error("Erreur Gemini Chat API:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
