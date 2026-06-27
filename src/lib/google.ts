import { google } from 'googleapis';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const ALGORITHM = 'aes-256-cbc';
const KEY = Buffer.from((process.env.ENCRYPTION_KEY || 'kiveclair_teem_sec_token_key_26').padEnd(32, '0'));

// 1. Chiffrement AES-256 des tokens
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

// 2. Déchiffrement AES-256 des tokens
export function decrypt(encryptedText: string): string {
  const parts = encryptedText.split(':');
  if (parts.length !== 2) throw new Error('Format de jeton chiffré invalide');
  const iv = Buffer.from(parts[0], 'hex');
  const encrypted = parts[1];
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// 3. Récupérer le client OAuth2 de base
export function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

// 4. Initialisation lazy-loaded de Supabase Admin
function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Variables Supabase manquantes");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

// 5. Récupérer un client Google API authentifié et rafraîchi pour un utilisateur
export async function getGoogleAuthClient(userId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('google_tokens')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    throw new Error('Compte Google non connecté');
  }

  const oauth2Client = getOAuth2Client();
  const accessToken = decrypt(data.access_token);
  const refreshToken = data.refresh_token ? decrypt(data.refresh_token) : undefined;

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: Number(data.expiry_date)
  });

  const now = Date.now();
  // Si le token expire dans moins de 5 minutes, on le rafraîchit
  if (Number(data.expiry_date) <= now + 5 * 60 * 1000 && refreshToken) {
    console.log(`Rafraîchissement du token Google pour l'utilisateur: ${userId}`);
    try {
      const { credentials } = await oauth2Client.refreshAccessToken();
      const newAccessToken = credentials.access_token!;
      const newExpiryDate = credentials.expiry_date!;

      // Enregistrer le nouveau token d'accès
      await supabase
        .from('google_tokens')
        .update({
          access_token: encrypt(newAccessToken),
          expiry_date: newExpiryDate
        })
        .eq('user_id', userId);

      oauth2Client.setCredentials(credentials);
    } catch (err) {
      console.error('Erreur rafraîchissement token Google:', err);
      throw new Error('Session Google expirée, veuillez reconnecter votre compte');
    }
  }

  return oauth2Client;
}
