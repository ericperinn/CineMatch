import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "./auth/auth.module";
import { FriendsModule } from "./friends/friends.module";
import { HealthModule } from "./health/health.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProfileModule } from "./profile/profile.module";
import { UsersModule } from "./users/users.module";
import { MatchModule } from "./match/match.module";
import { SessionsModule } from "./sessions/sessions.module";
import { PushModule } from "./push/push.module";
import { DevController } from "./dev/dev.controller";
import { DEFAULT_THROTTLE } from "./throttle.config";

const isDev = process.env.NODE_ENV !== "production";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env.local", ".env"],
      ignoreEnvFile: process.env.NODE_ENV === "production",
    }),
    ThrottlerModule.forRoot([DEFAULT_THROTTLE]),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    FriendsModule,
    ProfileModule,
    MatchModule,
    SessionsModule,
    PushModule,
  ],
  controllers: isDev ? [DevController] : [],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
