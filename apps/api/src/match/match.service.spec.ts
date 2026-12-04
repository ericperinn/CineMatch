import { SessionMode, SessionStatus, VoteType } from "@prisma/client";
import { matchConfig } from "../config/match.config";
import { MatchService } from "./match.service";

const DIM = 384;
const embedding = (value: number) => `[${new Array(DIM).fill(value).join(",")}]`;

function makePrisma() {
  return {
    $queryRawUnsafe: jest.fn(),
    matchSession: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    swipe: { upsert: jest.fn(), findFirst: jest.fn(), groupBy: jest.fn() },
    dislikeCooldown: { upsert: jest.fn() },
    movie: { findUnique: jest.fn(), findMany: jest.fn() },
  };
}

describe("MatchService", () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: MatchService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new MatchService(prisma as any);
  });

  describe("computeTasteVector", () => {
    it("returns null when the user has no embedded tastes", async () => {
      prisma.$queryRawUnsafe.mockResolvedValue([]);
      await expect(service.computeTasteVector("u1")).resolves.toBeNull();
    });

    it("weights favorites above diary entries", async () => {
      prisma.$queryRawUnsafe.mockResolvedValue([
        { source: "FAVORITE", embedding_str: embedding(1) },
        { source: "DIARY", embedding_str: embedding(0) },
      ]);
      const vector = await service.computeTasteVector("u1");
      const expected =
        matchConfig.FAVORITE_WEIGHT / (matchConfig.FAVORITE_WEIGHT + matchConfig.DIARY_WEIGHT);
      expect(vector).toHaveLength(DIM);
      expect(vector![0]).toBeCloseTo(expected);
    });

    it("ignores diary entries past the recency window", async () => {
      const recent = Array.from({ length: matchConfig.RECENCY_BIAS_WINDOW }, () => ({
        source: "DIARY",
        embedding_str: embedding(1),
      }));
      prisma.$queryRawUnsafe.mockResolvedValue([
        ...recent,
        { source: "DIARY", embedding_str: embedding(-100) },
      ]);
      const vector = await service.computeTasteVector("u1");
      expect(vector![0]).toBeCloseTo(1);
    });

    it("skips embeddings with the wrong dimension", async () => {
      prisma.$queryRawUnsafe.mockResolvedValue([{ source: "FAVORITE", embedding_str: "[1,2,3]" }]);
      await expect(service.computeTasteVector("u1")).resolves.toBeNull();
    });
  });

  describe("getMeetingPoint", () => {
    it("averages both vectors", () => {
      expect(service.getMeetingPoint([0, 2], [2, 4])).toEqual([1, 3]);
    });

    it("falls back to whichever vector exists", () => {
      expect(service.getMeetingPoint([1, 1], null)).toEqual([1, 1]);
      expect(service.getMeetingPoint(null, [2, 2])).toEqual([2, 2]);
      expect(service.getMeetingPoint(null, null)).toBeNull();
    });
  });

  describe("getNextBatch", () => {
    it("uses the cold-start query when nobody has a taste vector", async () => {
      prisma.matchSession.findUnique.mockResolvedValue({
        id: "s1",
        hostId: "h",
        guestId: "g",
        mode: SessionMode.DISCOVERY,
      });
      prisma.$queryRawUnsafe
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: "m1" }]);

      const batch = await service.getNextBatch("s1", 5);

      expect(batch).toEqual([{ id: "m1" }]);
      const [sql, ...params] = prisma.$queryRawUnsafe.mock.calls[2];
      expect(sql).toContain('"embeddingUpdatedAt" IS NOT NULL');
      expect(params).toEqual(["s1", 5]);
    });
  });

  describe("handleSwipe", () => {
    const session = { id: "s1", hostId: "h", guestId: "g" };

    beforeEach(() => {
      prisma.matchSession.findUnique.mockResolvedValue(session);
    });

    it("puts a disliked movie on cooldown", async () => {
      const result = await service.handleSwipe("s1", "h", "m1", VoteType.DISLIKE);
      expect(result).toEqual({ match: false, isCompleted: false });
      expect(prisma.dislikeCooldown.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId_movieId: { userId: "h", movieId: "m1" } } }),
      );
    });

    it("does not match when only one user liked the movie", async () => {
      prisma.swipe.findFirst.mockResolvedValue(null);
      const result = await service.handleSwipe("s1", "h", "m1", VoteType.LIKE);
      expect(result).toEqual({ match: false, isCompleted: false });
    });

    it("reports a match and completes the session when the podium is full", async () => {
      prisma.swipe.findFirst.mockResolvedValue({ id: "other" });
      prisma.swipe.groupBy.mockResolvedValue(
        Array.from({ length: matchConfig.PODIUM_SIZE }, (_, i) => ({ movieId: `m${i}` })),
      );
      prisma.movie.findUnique.mockResolvedValue({ id: "m1", title: "Heat" });

      const result = await service.handleSwipe("s1", "g", "m1", VoteType.LIKE);

      expect(result).toMatchObject({ match: true, isCompleted: true, currentCount: matchConfig.PODIUM_SIZE });
      expect(prisma.swipe.findFirst).toHaveBeenCalledWith({
        where: { sessionId: "s1", userId: "h", movieId: "m1", vote: VoteType.LIKE },
      });
      expect(prisma.matchSession.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: SessionStatus.COMPLETED }) }),
      );
    });
  });

  describe("abandonSession", () => {
    it("only abandons running sessions the user belongs to", async () => {
      prisma.matchSession.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.abandonSession("s1", "stranger")).resolves.toBeNull();
      expect(prisma.matchSession.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: "s1",
            status: SessionStatus.IN_PROGRESS,
            OR: [{ hostId: "stranger" }, { guestId: "stranger" }],
          },
        }),
      );
    });
  });
});
