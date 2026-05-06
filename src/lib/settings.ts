import { supabase } from "@/lib/supabase";

export const FINANCE_SETTING_KEYS = [
  "kiveclair_budget_annuel",
  "kiveclair_fonds_op",
  "kiveclair_tresorerie_btc",
  "kiveclair_tresorerie_usdt",
] as const;

export type FinanceSettingKey = (typeof FINANCE_SETTING_KEYS)[number];

const FALLBACK_SETTINGS: Record<FinanceSettingKey, string> = {
  kiveclair_budget_annuel: "6530",
  kiveclair_fonds_op: "1165",
  kiveclair_tresorerie_btc: "0.04634",
  kiveclair_tresorerie_usdt: "240",
};

function canUseLocalStorage() {
  return typeof window !== "undefined";
}

export function readLocalSetting(key: FinanceSettingKey) {
  if (!canUseLocalStorage()) {
    return FALLBACK_SETTINGS[key];
  }

  return window.localStorage.getItem(key) || FALLBACK_SETTINGS[key];
}

export function writeLocalSetting(key: FinanceSettingKey, value: string) {
  if (!canUseLocalStorage()) return;
  window.localStorage.setItem(key, value);
}

export async function loadFinanceSettings(keys: readonly FinanceSettingKey[]) {
  const fallbackEntries = keys.map((key) => [key, readLocalSetting(key)] as const);
  const fallback = Object.fromEntries(fallbackEntries) as Record<FinanceSettingKey, string>;

  const { data, error } = await supabase
    .from("settings")
    .select("key, value")
    .in("key", [...keys]);

  if (error) {
    console.error("Erreur récupération paramètres:", error);
    return fallback;
  }

  const remote = Object.fromEntries(
    (data || []).map((item) => [item.key as FinanceSettingKey, item.value]),
  ) as Partial<Record<FinanceSettingKey, string>>;

  return {
    ...fallback,
    ...remote,
  } as Record<FinanceSettingKey, string>;
}

export async function saveFinanceSettings(entries: Partial<Record<FinanceSettingKey, string>>) {
  const payload = Object.entries(entries)
    .filter(([, value]) => typeof value === "string")
    .map(([key, value]) => ({ key, value: value as string }));

  if (payload.length === 0) {
    return null;
  }

  const { error } = await supabase.from("settings").upsert(payload, {
    onConflict: "key",
  });

  if (error) {
    return error;
  }

  for (const row of payload) {
    if (
      row.key === "kiveclair_budget_annuel" ||
      row.key === "kiveclair_fonds_op" ||
      row.key === "kiveclair_tresorerie_btc" ||
      row.key === "kiveclair_tresorerie_usdt"
    ) {
      writeLocalSetting(row.key, row.value);
    }
  }

  return null;
}
