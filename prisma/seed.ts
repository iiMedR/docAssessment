import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { demoUsers } from "./users";

async function seed() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Set DATABASE_URL before seeding");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await db.$transaction(demoUsers.map(user => db.user.upsert({
      where: { email: user.email },
      create: user,
      update: { name: user.name },
    })));
  } finally {
    await db.$disconnect();
  }
}

seed().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
