import { afterAll, beforeAll, vi } from "vitest";
import { prisma } from "@/lib/prisma";

vi.mock("server-only", () => ({}));

beforeAll(() => {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.includes("_uji")) throw new Error("Integration test hanya boleh memakai database _uji");
});

afterAll(async () => prisma.$disconnect());
