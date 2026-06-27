const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { createClient } = require('@supabase/supabase-js');

const envPath = path.join(__dirname, '../.env.local');

// Helper to parse .env.local
function getEnvConfig() {
  const config = {};
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        config[parts[0].trim()] = parts.slice(1).join('=').trim();
      }
    });
  }
  return config;
}

const env = getEnvConfig();
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function main() {
  console.log("=== Générateur de Lien de Connexion Secours ===");
  
  if (!supabaseUrl) {
    console.error("Erreur: NEXT_PUBLIC_SUPABASE_URL non trouvée dans .env.local");
    rl.close();
    return;
  }
  console.log(`Supabase URL: ${supabaseUrl}`);

  // Demander la clé Service Role
  let serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    console.log("\nLa clé service_role (SUPABASE_SERVICE_ROLE_KEY) est requise pour générer le lien de contournement.");
    console.log("Vous pouvez la trouver dans Supabase Dashboard -> Settings -> API.");
    const inputKey = await question("Collez votre clé service_role : ");
    serviceRoleKey = inputKey.trim();
  }

  if (!serviceRoleKey) {
    console.error("Erreur: Clé requise absente.");
    rl.close();
    return;
  }

  // Demander l'adresse email à connecter
  const defaultEmail = "lamsasfenelon@gmail.com";
  const emailInput = await question(`\nAdresse e-mail à connecter [${defaultEmail}] : `);
  const email = emailInput.trim() || defaultEmail;

  console.log(`\nGénération du lien pour ${email}...`);

  try {
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const redirectTo = env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";

    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: email,
      options: {
        redirectTo: redirectTo
      }
    });

    if (error) {
      console.error("\n❌ Erreur Supabase lors de la génération du lien:", error.message);
    } else if (data && data.properties && data.properties.action_link) {
      const link = data.properties.action_link;
      console.log("\n✅ LIEN DE CONNEXION DIRECTE GÉNÉRÉ :");
      console.log("----------------------------------------");
      console.log(link);
      console.log("----------------------------------------");
      console.log("\nCopiez et collez ce lien directement dans votre navigateur pour vous connecter instantanément !");
    } else {
      console.error("\n❌ Aucun lien n'a pu être généré (vérifiez que l'utilisateur existe dans votre base Supabase).");
    }
  } catch (e) {
    console.error("\n❌ Erreur inattendue:", e.message);
  }

  rl.close();
}

main();
