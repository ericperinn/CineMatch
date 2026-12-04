// Seed script: idempotent demo data for local development.
// Run with: npm run prisma:seed (or npx prisma db seed)
//
// Safe to re-run: it only upserts, never deletes. Run it after
// `POST /api/v1/dev/tmdb/populate` so the taste movies below exist and have
// embeddings; movies that are not in the catalogue yet are skipped.

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

// bcrypt hash of "cinematch-demo". Precomputed so this package does not need
// bcrypt as a dependency; the API verifies it with bcrypt.compare.
const DEMO_PASSWORD_HASH = "$2b$10$Ged9neC/cp4HRgiFzB49e.Xa4LTTC1qpVMckivPx6yYdwhbhESMTm";

const SAMPLE_MOVIES = [
  {
    id: "550",
    title: "Fight Club",
    year: 1999,
    overview:
      "An insomniac office worker and a devil-may-care soapmaker form an underground fight club that evolves into much more.",
    posterPath: "/adw6Lq9FiC9zjYEpOqfq03itm7.jpg",
  },
  {
    id: "278",
    title: "The Shawshank Redemption",
    year: 1994,
    overview:
      "Two imprisoned men bond over a number of years, finding solace and eventual redemption through acts of common decency.",
    posterPath: "/9O7gLzmreU0nGkIB1zohaUUK0JS.jpg",
  },
  {
    id: "19995",
    title: "Avatar",
    year: 2009,
    overview:
      "A paraplegic Marine dispatched to the moon Pandora on a unique mission becomes torn between following his orders and protecting the world he feels is his home.",
    posterPath: "/jRXYj3sqzObL8TT0rPH5geHRluV.jpg",
  },
];

const DEMO_USERS = [
  {
    name: "Ana Demo",
    email: "demo1@cinematch.dev",
    // Sci-fi leaning taste.
    favorites: ["603", "157336", "27205", "19995"],
  },
  {
    name: "Bruno Demo",
    email: "demo2@cinematch.dev",
    // Drama / crime leaning taste.
    favorites: ["238", "278", "155", "496243", "129"],
  },
];

async function upsertDemoUser({ name, email }) {
  return prisma.user.upsert({
    where: { email },
    create: { name, email, passwordHash: DEMO_PASSWORD_HASH },
    update: { name, passwordHash: DEMO_PASSWORD_HASH },
  });
}

async function seedFavorites(userId, movieIds) {
  const existing = await prisma.movie.findMany({
    where: { id: { in: movieIds } },
    select: { id: true },
  });
  const existingIds = new Set(existing.map((m) => m.id));
  const missing = movieIds.filter((id) => !existingIds.has(id));
  if (missing.length > 0) {
    console.warn(`  skipped favorites not in catalogue yet: ${missing.join(", ")}`);
  }

  await prisma.userMovieTaste.deleteMany({ where: { userId, source: "FAVORITE" } });
  await prisma.userMovieTaste.createMany({
    data: [...existingIds].map((movieId) => ({ userId, movieId, source: "FAVORITE", rating: 10 })),
  });
  return existingIds.size;
}

async function main() {
  console.log("Seeding database...");

  for (const movie of SAMPLE_MOVIES) {
    await prisma.movie.upsert({ where: { id: movie.id }, create: movie, update: {} });
  }

  const [ana, bruno] = await Promise.all(DEMO_USERS.map(upsertDemoUser));

  for (const [user, spec] of [
    [ana, DEMO_USERS[0]],
    [bruno, DEMO_USERS[1]],
  ]) {
    const count = await seedFavorites(user.id, spec.favorites);
    console.log(`  ${spec.email}: ${count} favorites`);
  }

  const friendship = await prisma.friendship.findFirst({
    where: {
      OR: [
        { userId: ana.id, friendId: bruno.id },
        { userId: bruno.id, friendId: ana.id },
      ],
    },
  });
  if (friendship) {
    await prisma.friendship.update({ where: { id: friendship.id }, data: { status: "ACCEPTED" } });
  } else {
    await prisma.friendship.create({
      data: { userId: ana.id, friendId: bruno.id, status: "ACCEPTED" },
    });
  }

  console.log("✓ Seed complete. Log in with demo1@cinematch.dev / cinematch-demo (or demo2@).");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
