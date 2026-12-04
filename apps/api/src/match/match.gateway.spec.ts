import { WebSocket } from "ws";
import { matchConfig } from "../config/match.config";
import { MatchGateway } from "./match.gateway";

function fakeSocket() {
  return { readyState: WebSocket.OPEN, send: jest.fn(), close: jest.fn() } as any;
}

function connect(gateway: MatchGateway, socket: any, userId: string) {
  return gateway.handleConnection(socket, {
    url: `/match?token=${userId}`,
    headers: { host: "localhost" },
  });
}

const sentEvents = (socket: any) =>
  socket.send.mock.calls.map(([raw]: [string]) => JSON.parse(raw));

describe("MatchGateway disconnect handling", () => {
  let matchService: { abandonActiveSessionsFor: jest.Mock; abandonSession: jest.Mock };
  let gateway: MatchGateway;

  beforeEach(() => {
    jest.useFakeTimers();
    matchService = { abandonActiveSessionsFor: jest.fn(), abandonSession: jest.fn() };
    const jwt = { verify: (token: string) => ({ sub: token }) };
    const config = { get: () => "secret" };
    const push = { sendToUser: jest.fn().mockResolvedValue(undefined) };
    gateway = new MatchGateway(jwt as any, config as any, matchService as any, push as any);
  });

  afterEach(() => jest.useRealTimers());

  it("abandons the user's sessions and tells the partner after the grace period", async () => {
    const host = fakeSocket();
    const guest = fakeSocket();
    await connect(gateway, host, "host");
    await connect(gateway, guest, "guest");
    matchService.abandonActiveSessionsFor.mockResolvedValue([
      { id: "s1", hostId: "host", guestId: "guest" },
    ]);

    gateway.handleDisconnect(host);
    jest.advanceTimersByTime(matchConfig.DISCONNECT_GRACE_MS - 1);
    expect(matchService.abandonActiveSessionsFor).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    expect(matchService.abandonActiveSessionsFor).toHaveBeenCalledWith("host");
    expect(sentEvents(guest)).toContainEqual({
      event: "session:abandoned",
      data: { sessionId: "s1", reason: "partner-disconnected" },
    });
  });

  it("keeps the sessions when the user reconnects within the grace period", async () => {
    const first = fakeSocket();
    await connect(gateway, first, "host");
    gateway.handleDisconnect(first);

    await connect(gateway, fakeSocket(), "host");
    await jest.advanceTimersByTimeAsync(matchConfig.DISCONNECT_GRACE_MS);

    expect(matchService.abandonActiveSessionsFor).not.toHaveBeenCalled();
  });

  it("ignores the close of a socket that was already replaced", async () => {
    const stale = fakeSocket();
    await connect(gateway, stale, "host");
    await connect(gateway, fakeSocket(), "host");

    gateway.handleDisconnect(stale);
    await jest.advanceTimersByTimeAsync(matchConfig.DISCONNECT_GRACE_MS);

    expect(matchService.abandonActiveSessionsFor).not.toHaveBeenCalled();
  });

  it("notifies only the partner when a user leaves", async () => {
    const host = fakeSocket();
    const guest = fakeSocket();
    await connect(gateway, host, "host");
    await connect(gateway, guest, "guest");
    matchService.abandonSession.mockResolvedValue({ id: "s1", hostId: "host", guestId: "guest" });

    await gateway.handleLeaveSession(guest, { sessionId: "s1" });

    expect(matchService.abandonSession).toHaveBeenCalledWith("s1", "guest");
    expect(sentEvents(host)).toEqual([
      { event: "session:abandoned", data: { sessionId: "s1", reason: "partner-left" } },
    ]);
    expect(guest.send).not.toHaveBeenCalled();
  });
});
