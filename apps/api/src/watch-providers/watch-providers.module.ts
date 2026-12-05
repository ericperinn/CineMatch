import { Module } from "@nestjs/common";
import { WatchProvidersService } from "./watch-providers.service";

@Module({
  providers: [WatchProvidersService],
  exports: [WatchProvidersService],
})
export class WatchProvidersModule {}
