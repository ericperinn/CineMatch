import { InjectQueue } from "@nestjs/bull";
import { Injectable } from "@nestjs/common";
import { Queue } from "bull";

import { QUEUE_NAMES } from "./queue-names";

export interface PopulateTmdbJob {
  trendingPages: number;
  popularPages: number;
}

@Injectable()
export class PopulateQueueService {
  constructor(
    @InjectQueue(QUEUE_NAMES.POPULATE_TMDB)
    private readonly queue: Queue<PopulateTmdbJob>,
  ) {}

  enqueuePopulateTmdb(params: PopulateTmdbJob) {
    return this.queue.add(params, {
      attempts: 3,
      backoff: { type: "exponential", delay: 5_000 },
      removeOnComplete: 50,
      removeOnFail: 50,
    });
  }
}
