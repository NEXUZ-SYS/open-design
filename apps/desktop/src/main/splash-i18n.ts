export type SplashLang = "pt" | "en" | "es";

export type SplashStrings = {
  starting: string;
  preparing: string;
  errorTitle: string;
  errorBody: string;
  restart: string;
};

const STRINGS: Record<SplashLang, SplashStrings> = {
  pt: {
    starting: "Iniciando…",
    preparing: "Preparando serviços…",
    errorTitle: "Não foi possível iniciar o Open Design",
    errorBody: "Verifique se outra instância já está em execução.",
    restart: "Reiniciar",
  },
  en: {
    starting: "Starting…",
    preparing: "Preparing services…",
    errorTitle: "Open Design could not start",
    errorBody: "Check whether another instance is already running.",
    restart: "Restart",
  },
  es: {
    starting: "Iniciando…",
    preparing: "Preparando servicios…",
    errorTitle: "No se pudo iniciar Open Design",
    errorBody: "Comprueba si ya hay otra instancia en ejecución.",
    restart: "Reiniciar",
  },
};

export function resolveSplashLang(locale: string | undefined): SplashLang {
  if (locale == null) return "en";
  const lower = locale.toLowerCase();
  if (lower.startsWith("pt")) return "pt";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("en")) return "en";
  return "en";
}

export function resolveSplashStrings(locale: string | undefined): SplashStrings {
  return STRINGS[resolveSplashLang(locale)];
}
