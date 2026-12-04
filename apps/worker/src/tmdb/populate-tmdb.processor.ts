import { InjectQueue, Process, Processor } from "@nestjs/bull";
import { Logger } from "@nestjs/common";
import { Job, Queue } from "bull";

import { DiscoverMovieJob, PopulateTmdbJob, QUEUE_NAMES } from "../queues/queue-names";
import { TmdbClient } from "./tmdb.client";

@Processor(QUEUE_NAMES.POPULATE_TMDB)
export class PopulateTmdbProcessor {
  private readonly logger = new Logger(PopulateTmdbProcessor.name);

  constructor(
    private readonly tmdb: TmdbClient,
    @InjectQueue(QUEUE_NAMES.DISCOVER_MOVIE)
    private readonly discoverQueue: Queue<DiscoverMovieJob>,
  ) {}

  @Process()
  async handle(job: Job<PopulateTmdbJob>) {
    const trendingPages = Math.max(0, Number(job.data?.trendingPages ?? 0));
    const popularPages = Math.max(0, Number(job.data?.popularPages ?? 0));

    const ids = new Set<string>();

    for (let page = 1; page <= trendingPages; page++) {
      const movies = await this.tmdb.getTrendingMovies(page);
      movies.forEach((m) => ids.add(String(m.id)));
    }

    for (let page = 1; page <= popularPages; page++) {
      const movies = await this.tmdb.getPopularMovies(page);
      movies.forEach((m) => ids.add(String(m.id)));
    }

    // No fixed jobId: DiscoverMovieProcessor is idempotent, and a fixed id
    // would make Bull silently drop re-enqueues while the old job is retained.
    await this.discoverQueue.addBulk(
      [...ids].map((tmdbId) => ({
        data: { tmdbId },
        opts: { removeOnComplete: 200, removeOnFail: 50, attempts: 5, backoff: { type: "exponential", delay: 10_000 } },
      })),
    );

    this.logger.log(`populate-tmdb enqueued ${ids.size} discover-movie jobs`);
    return { enqueued: ids.size };
  }
}
