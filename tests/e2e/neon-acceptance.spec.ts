import { test, expect } from "@playwright/test";

const email = process.env.NEON_ACCEPTANCE_EMAIL;
const password = process.env.NEON_ACCEPTANCE_PASSWORD;
const fullName = process.env.NEON_ACCEPTANCE_FULL_NAME ?? "RivetDocket Acceptance";
const organizationName = process.env.NEON_ACCEPTANCE_ORG_NAME ?? `Acceptance Workspace ${Date.now()}`;

test("Neon signup → profile → organization → dashboard", async ({ page }) => {
  test.skip(!email || !password, "Set NEON_ACCEPTANCE_EMAIL and NEON_ACCEPTANCE_PASSWORD for a dedicated test account.");

  await page.goto("/register");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Work email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Create account" }).click();

  // This milestone requires Neon Auth to issue a usable session after signup.
  // If email verification is enabled, verify the address and rerun from /login.
  await expect(page).toHaveURL(/\/onboarding(?:\?.*)?$/, { timeout: 30_000 });

  await expect(page.getByRole("heading", { name: "Set up your organisation" })).toBeVisible();
  await page.getByLabel("Organisation legal name").fill(organizationName);
  await page.getByRole("button", { name: "Create workspace" }).click();

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /Good to see you/ })).toBeVisible();
  await expect(page.getByText(organizationName, { exact: true })).toBeVisible();
  await expect(page.getByText("owner", { exact: true })).toBeVisible();
  await expect(page.getByText("Tracked obligations", { exact: true })).toBeVisible();
});
