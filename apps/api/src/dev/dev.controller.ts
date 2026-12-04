import { Body, Controller, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { PopulateQueueService } from "../profile/populate.queue";
import { ProfileService } from "../profile/profile.service";

const MAX_TMDB_PAGES = 25;
const DEFAULT_TMDB_PAGES = 2;

function clampPages(value: unknown): number {
  const pages = Number(value ?? DEFAULT_TMDB_PAGES);
  if (!Number.isFinite(pages)) return DEFAULT_TMDB_PAGES;
  return Math.max(0, Math.min(MAX_TMDB_PAGES, Math.floor(pages)));
}

// Registered only outside production (see AppModule).
@ApiTags("dev")
@Controller("dev")
export class DevController {
  constructor(
    private readonly profile: ProfileService,
    private readonly populateQueue: PopulateQueueService,
  ) {}

  @Post("tmdb/discover")
  @ApiOperation({ summary: "DEV: enqueue TMDB movie IDs for hydration + embeddings" })
  enqueueTmdbIds(@Body() body: { tmdbIds?: Array<string | number> }) {
    const tmdbIds = Array.isArray(body?.tmdbIds) ? body.tmdbIds.map(String) : [];
    return this.profile.enqueueDiscoverMovies(tmdbIds);
  }

  @Post("tmdb/populate")
  @ApiOperation({ summary: "DEV: enqueue TMDB trending + popular movies for hydration + embeddings" })
  async populate(@Body() body: { trendingPages?: number; popularPages?: number }) {
    const trendingPages = clampPages(body?.trendingPages);
    const popularPages = clampPages(body?.popularPages);

    const job = await this.populateQueue.enqueuePopulateTmdb({ trendingPages, popularPages });
    return { ok: true, jobId: job.id, trendingPages, popularPages };
  }
}
