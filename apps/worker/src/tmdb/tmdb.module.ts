import { BullModule } from "@nestjs/bull";
import { Global, Module } from "@nestjs/common";

import { QUEUE_NAMES } from "../queues/queue-names";
import { PopulateTmdbProcessor } from "./populate-tmdb.processor";
import { TmdbClient } from "./tmdb.client";

@Global()
@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.DISCOVER_MOVIE }),
    BullModule.registerQueue({ name: QUEUE_NAMES.POPULATE_TMDB }),
  ],
  providers: [TmdbClient, PopulateTmdbProcessor],
  exports: [TmdbClient],
})
export class TmdbModule {}
