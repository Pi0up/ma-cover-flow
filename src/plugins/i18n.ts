import { watch } from "vue";
import { createI18n } from "vue-i18n";
import { settings, type LanguagePreference } from "@/plugins/settings";
import en from "@/translations/en.json";
import fr from "@/translations/fr.json";

export function detectDefaultLocale(): "en" | "fr" {
  if (typeof navigator === "undefined") return "en";
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function resolveLocale(pref: LanguagePreference): "en" | "fr" {
  if (pref === "en" || pref === "fr") return pref;
  return detectDefaultLocale();
}

export const i18n = createI18n({
  legacy: false,
  locale: resolveLocale(settings.language),
  fallbackLocale: "en",
  messages: {
    en,
    fr,
  },
});

watch(
  () => settings.language,
  (pref) => {
    i18n.global.locale.value = resolveLocale(pref);
  },
);
