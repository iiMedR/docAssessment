import { expect, test } from "vitest";
import { demoUsers } from "../../prisma/users";

test("three distinct demo identities use reserved addresses", () => {
  expect(demoUsers).toHaveLength(3);
  expect(new Set(demoUsers.map(user => user.email)).size).toBe(3);
  for (const user of demoUsers) expect(user.email).toMatch(/^[a-z]+@example\.test$/);
});
