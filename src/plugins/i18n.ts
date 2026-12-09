import { createI18n } from "vue-i18n";
import en from "@/translations/en.json";
import fr from "@/translations/fr.json";

function detectDefaultLocale(): "en" | "fr" {
  if (typeof navigator === "undefined") return "en";
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export const i18n = createI18n({
  legacy: false,
  locale: detectDefaultLocale(),
  fallbackLocale: "en",
  messages: {
    en,
    fr,
  },
});
