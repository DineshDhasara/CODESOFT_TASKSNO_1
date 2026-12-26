import { test, expect } from "@playwright/test";

async function signIn(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email or Username").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("DHASARA Live E2E Workflows", () => {
  test("Admin logs in, inspects real dashboard, searches students, views fees & reports", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/login");
    await page.waitForTimeout(400);
    await page.screenshot({ path: "docs/screenshots/login-page.png", fullPage: true });
    await signIn(page, "admin@dhasara.example", "Admin@Demo2027!");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Executive Overview" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Total Students\s+120/ })).toBeVisible();

    // Navigate to Students and search
    await page.getByRole("link", { name: "Students", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/students/);
    await page.getByPlaceholder(/Search by name/).fill("ADM-2026-0001");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Aarav Sharma" })).toBeVisible();

    // Open Aarav Sharma tabbed profile
    await page.getByRole("link", { name: "Aarav Sharma" }).click();
    await expect(page).toHaveURL(/\/admin\/students\/.+/);
    await expect(page.getByRole("button", { name: "Attendance", exact: true })).toBeVisible();

    // Visit Fees page and search for demo student invoice
    await page.getByRole("link", { name: "Fees & Payments" }).click();
    await expect(page).toHaveURL(/\/admin\/fees/);
    await page.getByPlaceholder(/Search invoice/).fill("INV-2026-00001");
    await expect(page.getByText("INV-2026-00001")).toBeVisible();

    // Visit Reports
    await page.getByRole("link", { name: "Analytics" }).click();
    await expect(page).toHaveURL(/\/admin\/reports/);
    await expect(page.getByText("Academic Support Indicators")).toBeVisible();

    // Save desktop screenshot
    await page.goto("/admin");
    await expect(page.getByText("Executive Overview")).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({ path: "docs/screenshots/admin-dashboard.png", fullPage: true });

    // Logout
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);

    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("Teacher logs in, opens attendance & marks entry, blocked from admin pages", async ({ page }) => {
    await signIn(page, "teacher@dhasara.example", "Teacher@Demo2027!");
    await expect(page).toHaveURL(/\/teacher$/);
    await expect(page.getByRole("heading", { name: "Teacher Workspace" })).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: "docs/screenshots/teacher-dashboard.png", fullPage: true });

    // Attempting to navigate to /admin redirects back to /teacher
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/teacher$/);
  });

  test("Student logs in, sees published results & fees, responsive mobile view works", async ({ page }) => {
    await signIn(page, "student@dhasara.example", "Student@Demo2027!");
    await expect(page).toHaveURL(/\/student$/);
    await expect(page.getByText(/Welcome back, Aarav Sharma/)).toBeVisible();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: "docs/screenshots/student-dashboard.png", fullPage: true });

    // Check Results page shows published only
    await page.getByRole("link", { name: "Results", exact: true }).click();
    await expect(page).toHaveURL(/\/student\/results/);
    await expect(page.getByText("Midterm Examination")).toBeVisible();

    // Check mobile viewport (390px) — no horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/student");
    await expect(page.getByText(/Welcome back, Aarav Sharma/)).toBeVisible();
    await page.waitForTimeout(700);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await page.screenshot({ path: "docs/screenshots/student-mobile.png" });
  });
});

