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
  let matchService: Record<string, jest.Mock>;
  let watchProviders: { region: string; getForMovies: jest.Mock };
  let gateway: MatchGateway;

  beforeEach(() => {
    jest.useFakeTimers();
    matchService = {
      abandonActiveSessionsFor: jest.fn(),
      abandonSession: jest.fn(),
      handleSwipe: jest.fn(),
      joinSession: jest.fn(),
      getPodium: jest.fn(),
    };
    watchProviders = { region: "BR", getForMovies: jest.fn() };
    const jwt = { verify: (token: string) => ({ sub: token }) };
    const config = { get: () => "secret" };
    const push = { sendToUser: jest.fn().mockResolvedValue(undefined) };
    gateway = new MatchGateway(jwt as any, config as any, matchService as any, push as any, watchProviders as any);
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

  it("sends the podium with where-to-watch data to both users", async () => {
    const host = fakeSocket();
    const guest = fakeSocket();
    await connect(gateway, host, "host");
    await connect(gateway, guest, "guest");
    const movie = { id: "157336", title: "Interstellar" };
    const stream = [{ id: 119, name: "Amazon Prime Video", logoPath: "/p.png" }];
    matchService.handleSwipe.mockResolvedValue({
      match: true,
      movie,
      currentCount: 3,
      podiumSize: 3,
      isCompleted: true,
    });
    matchService.joinSession.mockResolvedValue({ id: "s1", hostId: "host", guestId: "guest" });
    matchService.getPodium.mockResolvedValue([movie, { id: "2", title: "Heat" }]);
    watchProviders.getForMovies.mockResolvedValue(
      new Map([
        ["157336", { link: "l", stream, rent: [], buy: [] }],
        ["2", null],
      ]),
    );

    await gateway.handleSwipe(guest, { sessionId: "s1", movieId: "157336", vote: "LIKE" as any });

    const expected = {
      event: "session:completed",
      data: {
        podium: [
          { ...movie, watchProviders: { link: "l", stream, rent: [], buy: [] } },
          { id: "2", title: "Heat", watchProviders: null },
        ],
        region: "BR",
        enrichmentFailed: true,
      },
    };
    expect(sentEvents(host)).toContainEqual(expected);
    expect(sentEvents(guest)).toContainEqual(expected);
  });
});
