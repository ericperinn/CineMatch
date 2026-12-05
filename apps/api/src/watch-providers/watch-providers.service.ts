import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { watchProvidersConfig } from "../config/watch-providers.config";

export interface WatchProvider {
  id: number;
  name: string;
  logoPath: string;
}

export interface WatchProviders {
  /** TMDB's "where to watch" page for the region, which links out to each service. */
  link: string | null;
  stream: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

interface TmdbProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority: number;
}

interface TmdbRegionProviders {
  link?: string;
  flatrate?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
}

const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const HOUR_MS = 3_600_000;

// TMDB lists add-on channels and ad tiers as separate services
// ("HBO Max Amazon Channel", "Prime Video with Ads"); the base service is
// already in the list, so these only add noise.
const VARIANT_PATTERN = /\b(channel|with ads)\b/i;

@Injectable()
export class WatchProvidersService {
  private readonly logger = new Logger(WatchProvidersService.name);
  private readonly cache = new Map<string, { value: WatchProviders; expiresAt: number }>();
  private readonly apiKey: string | undefined;
  readonly region: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>("TMDB_API_KEY");
    this.region = config.get<string>("WATCH_REGION") || watchProvidersConfig.DEFAULT_REGION;
  }

  /** Providers per TMDB movie id; a movie maps to null when the lookup failed. */
  async getForMovies(movieIds: string[]): Promise<Map<string, WatchProviders | null>> {
    const entries = await Promise.all(
      movieIds.map(async (id) => [id, await this.getForMovie(id)] as const),
    );
    return new Map(entries);
  }

  async getForMovie(movieId: string): Promise<WatchProviders | null> {
    const cacheKey = `${this.region}:${movieId}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    if (!this.apiKey) return null;

    try {
      const url = `${TMDB_BASE_URL}/movie/${encodeURIComponent(movieId)}/watch/providers?api_key=${this.apiKey}`;
      const response = await fetch(url, {
        signal: AbortSignal.timeout(watchProvidersConfig.REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`TMDB returned ${response.status}`);

      const body = (await response.json()) as { results?: Record<string, TmdbRegionProviders> };
      const value = toWatchProviders(body.results?.[this.region]);
      this.cache.set(cacheKey, {
        value,
        expiresAt: Date.now() + watchProvidersConfig.CACHE_TTL_HOURS * HOUR_MS,
      });
      return value;
    } catch (error: any) {
      this.logger.warn(`Watch providers for movie ${movieId} failed: ${error.message}`);
      return null;
    }
  }
}

export function toWatchProviders(regional: TmdbRegionProviders | undefined): WatchProviders {
  return {
    link: regional?.link ?? null,
    stream: pick(regional?.flatrate),
    rent: pick(regional?.rent),
    buy: pick(regional?.buy),
  };
}

function pick(providers: TmdbProvider[] | undefined): WatchProvider[] {
  return (providers ?? [])
    .filter((p) => !VARIANT_PATTERN.test(p.provider_name))
    .sort((a, b) => a.display_priority - b.display_priority)
    .slice(0, watchProvidersConfig.MAX_PER_KIND)
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path }));
}
