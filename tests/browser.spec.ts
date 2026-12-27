import { test, expect } from "@playwright/test";
import { pdf } from "./sample";
test("student workflow", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Analyze my resume").waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({ path: ".local/landing.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({ path: ".local/mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByText("Analyze my resume").click();
  await page.getByLabel("Name").fill("Alex");
  await page.getByLabel("Email").fill("alex@example.org");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("Upload resume").waitFor();
  await page.screenshot({ path: ".local/dashboard.png" });
  await page.getByLabel("Toggle theme").click();
  await expect(page.locator(".shell")).toHaveClass(/dark/);
  await page.getByText("Upload resume").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: pdf(),
  });
  await page.getByText("Upload PDF").click();
  await page.getByRole("link", { name: "Review" }).click({ timeout: 10000 });
  await page.getByText("Check resume", { exact: true }).click();
  await expect(page.getByText(/Missing job keywords/)).toContainText("Testing");
  await page.getByLabel("Level").first().selectOption("3");
  await page.getByText("Save & explore jobs").click();
  if (process.env.LIVE_INDIA_TEST === "1") {
    await page
      .getByRole("button", { name: "Freshers & early careers" })
      .click();
    await expect(
      page.getByText("Early career · India · Greenhouse").first(),
    ).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Internships" }).click();
    await expect(
      page.getByText("Internship · India · Greenhouse").first(),
    ).toBeVisible();
    await expect(
      page.getByText("View job & apply", { exact: false }).first(),
    ).toHaveAttribute("href", /^https:/);
    await page.getByRole("button", { name: "Bookmark" }).first().click();
    await expect(
      page
        .locator('button[aria-label="Bookmark"] svg[fill="currentColor"]')
        .first(),
    ).toBeVisible();
    await page.getByText("Calculate match").first().click();
    await expect(page.getByText(/CareerPilot estimates level/)).toBeVisible();
    await page.getByRole("link", { name: "Explore jobs" }).click();
    await page.getByRole("button", { name: "Practice & curated" }).click();
  }
  await page.getByText("Calculate match").first().click();
  await page.getByText("View roadmap").click();
  await page.getByText("Create practice plan").click();
  const guide = page.getByRole("link", { name: /Vitest/ });
  await expect(guide).toHaveAttribute("href", "https://vitest.dev/guide/");
  await expect(guide).toHaveAttribute("target", "_blank");
  await page.getByRole("checkbox").first().click();
  await expect(page.getByText(/1 of .* complete/)).toBeVisible();
  await page.reload();
  await expect(guide).toBeVisible();
  await expect(page.getByText(/1 of .* complete/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("admin publishes a role", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.org");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Administration").click();
  for (const [key, value] of Object.entries({
    title: "Junior tester",
    company: "Sample",
    location: "Remote",
    description: "Test web applications",
  }))
    await page.locator("input[name=" + key + "]").fill(value);
  await page.getByLabel("name", { exact: true }).fill("Testing");
  await page.getByText("Publish job", { exact: true }).click();
  await expect(page.getByText("Junior tester")).toBeVisible();
});
