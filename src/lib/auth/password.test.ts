import { describe, expect, it } from "vitest";
import { hashDashboardPassword, verifyDashboardPassword } from "@/lib/auth/password";

describe("dashboard password hashing", () => {
  it("verifies scrypt password hashes", async () => {
    const passwordHash = await hashDashboardPassword("DemoAdmin123!", "test-salt");

    await expect(verifyDashboardPassword("DemoAdmin123!", passwordHash)).resolves.toBe(true);
    await expect(verifyDashboardPassword("wrong-password", passwordHash)).resolves.toBe(false);
  });

  it("rejects missing or malformed password hashes", async () => {
    await expect(verifyDashboardPassword("DemoAdmin123!", null)).resolves.toBe(false);
    await expect(verifyDashboardPassword("DemoAdmin123!", "not-a-supported-hash")).resolves.toBe(false);
  });
});
