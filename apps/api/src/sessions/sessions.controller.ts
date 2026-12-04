import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthenticatedUser, CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SessionsService } from "./sessions.service";

@ApiTags("sessions")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("sessions")
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get("invites")
  @ApiOperation({ summary: "List recent sessions the current user was invited to and has not joined yet" })
  invites(@CurrentUser() user: AuthenticatedUser) {
    return this.sessions.listPendingInvites(user.id);
  }

  @Get("history")
  @ApiOperation({ summary: "List completed and abandoned sessions for the current user" })
  history(@CurrentUser() user: AuthenticatedUser) {
    return this.sessions.listHistory(user.id);
  }
}
