import path from "node:path";
import { createPrismaClient } from "../src/index";
import { config } from "dotenv";

config({ path: path.resolve(__dirname, "../../../.env") });

const prisma = createPrismaClient(process.env.DATABASE_URL!);

const subQueues = [
  { name: "Черга 1.1", code: "GPV1.1" },
  { name: "Черга 1.2", code: "GPV1.2" },
  { name: "Черга 2.1", code: "GPV2.1" },
  { name: "Черга 2.2", code: "GPV2.2" },
  { name: "Черга 3.1", code: "GPV3.1" },
  { name: "Черга 3.2", code: "GPV3.2" },
  { name: "Черга 4.1", code: "GPV4.1" },
  { name: "Черга 4.2", code: "GPV4.2" },
  { name: "Черга 5.1", code: "GPV5.1" },
  { name: "Черга 5.2", code: "GPV5.2" },
  { name: "Черга 6.1", code: "GPV6.1" },
  { name: "Черга 6.2", code: "GPV6.2" },
];

export async function up() {
  for (const sq of subQueues) {
    await prisma.subQueue.upsert({
      where: { code: sq.code },
      update: { name: sq.name },
      create: sq,
    });
  }
}

export async function main() {
  await up();
}

main()
  .catch(async (e) => {
    console.error(e);

    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
