export const watchProvidersConfig = {
  DEFAULT_REGION: "BR",              // ISO 3166-1; override com WATCH_REGION
  CACHE_TTL_HOURS: 12,               // catálogos de streaming mudam devagar
  REQUEST_TIMEOUT_MS: 4_000,         // o pódio não espera mais que isso
  MAX_PER_KIND: 4,                   // logos por categoria (stream, aluguel, compra)
};
