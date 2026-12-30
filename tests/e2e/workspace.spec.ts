import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { db } from "../../src/server/db";

const created = new Set<string>();
const errors: string[] = [];
const title = "Document title";
const body = "Document content";

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource")) errors.push(msg.text());
  });
  // Capture IDs before navigation releases the browser response body.
  await page.route(/\/api\/documents(\/import)?$/, async route => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    if (response.status() === 201) created.add((await response.json()).id);
    await route.fulfill({ response });
  });
});

test.afterEach(async () => {
  if (created.size) await db.document.deleteMany({ where: { id: { in: [...created] } } });
  created.clear();
  expect(errors).toEqual([]);
});
test.afterAll(async () => { await db.$disconnect(); });

async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.CAPTURE_UI) await page.screenshot({ path: "test-results/" + name + ".png" });
}

async function choose(page: Page, name = "Maya Chen") {
  await page.getByRole("button", { name: new RegExp(name + " ") }).click();
  await expect(page.getByRole("heading", { name: "Documents", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch demo account, " + name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Document list" })).toBeVisible();
}

async function switchAccount(page: Page, name: string) {
  await page.getByRole("button", { name: /Switch demo account/ }).click();
  await choose(page, name);
}

async function create(page: Page) {
  await page.goto("/");
  await choose(page);
  await page.getByRole("button", { name: "New document" }).click();
  await expect(page.getByLabel(body)).toBeEditable();
}

async function saved(page: Page) {
  await expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 10000 });
}

test("account picker, formatting, confirmed save, reload and workspace", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Choose a demo account" })).toBeVisible();
  await expect(page.locator(".person")).toHaveCount(3);
  await capture(page, "desktop-login");
  await choose(page);
  await expect(page.getByRole("region", { name: "Document list" })).toBeVisible();
  await capture(page, "desktop-workspace");
  await page.getByRole("button", { name: "New document" }).click();
  const name = "Release notes " + Date.now();
  await page.getByLabel(title).fill(name);
  const editor = page.getByLabel(body);
  await editor.click();
  await page.keyboard.type("Product update");
  await page.getByLabel("Text style").selectOption("2");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  for (const mark of ["Bold", "Italic", "Underline"]) {
    await page.getByRole("button", { name: mark, exact: true }).click();
  }
  await page.keyboard.type("A new draft");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("First item");
  await page.getByRole("button", { name: "Numbered list" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(editor.locator("ul")).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(editor.locator("ol")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByLabel(title)).toHaveValue(name);
  await expect(editor.locator("h2")).toHaveText("Product update");
  for (const mark of ["strong", "em", "u"]) await expect(editor.locator(mark).first()).toHaveText("A new draft");
  await expect(editor.locator("ol li")).toHaveText("First item");
  await capture(page, "desktop-editor");
  await page.getByRole("button", { name: "Back to workspace" }).click();
  await page.getByRole("button", { name: "Owned by me" }).click();
  await expect(page.getByRole("link", { name: new RegExp(name) })).toContainText("Maya Chen");
  await capture(page, "desktop-list");
  await page.getByRole("button", { name: "Shared with me" }).click();
  await expect(page.getByText(name)).toHaveCount(0);
});

test("mobile text import, reopen and sign out", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".person")).toHaveCount(3);
  await capture(page, "mobile-login");
  await choose(page, "Sam Patel");
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: "test.csv", mimeType: "text/csv", buffer: Buffer.from("abc") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("UTF-8");
  const name = "Brief " + Date.now();
  await input.setInputFiles({ name: name + ".txt", mimeType: "text/plain", buffer: Buffer.from("Intro\r\n\n<b>Résumé</b>") });
  await expect(page.getByLabel(title)).toHaveValue(name);
  await expect(page.getByLabel(body).locator("p")).toHaveText(["Intro", "", "<b>Résumé</b>"]);
  await capture(page, "mobile-editor");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByLabel("Recipient")).toBeVisible();
  await capture(page, "mobile-sharing");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Back to workspace" }).click();
  const link = page.getByRole("link", { name: new RegExp(name) });
  await expect(link).toBeVisible();
  await capture(page, "mobile-list");
  await link.click();
  await expect(page.getByLabel(body)).toContainText("Résumé");
  await page.getByRole("button", { name: /Switch demo account/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Choose a demo account" })).toBeVisible();
});

test("viewer, editor and revoked access across account switches", async ({ page }) => {
  test.setTimeout(80000);
  await create(page);
  const url = page.url();
  const name = "Review " + Date.now();
  await page.getByLabel(title).fill(name);
  await page.getByLabel(body).fill("Initial");
  const share = page.getByRole("button", { name: "Share", exact: true });
  await share.click();
  await page.getByLabel("Recipient").selectOption({ label: "Leo Rivera" });
  await page.getByRole("button", { name: "Grant access" }).click();
  await expect(page.getByText("Leo Rivera can now view.")).toBeVisible();
  await capture(page, "desktop-sharing");
  await page.getByRole("button", { name: "Done" }).click();
  await switchAccount(page, "Leo Rivera");
  await page.getByRole("button", { name: "Shared with me" }).click();
  const link = page.getByRole("link", { name: new RegExp(name) });
  await expect(link).toContainText("Viewer");
  await link.click();
  await expect(page.getByLabel(body)).toHaveText("Initial");
  await expect(page.getByLabel(body)).toHaveAttribute("contenteditable", "false");
  await expect(page.getByLabel(title)).toHaveCount(0);
  await expect(page.getByLabel("Formatting")).toHaveCount(0);
  await expect(share).toHaveCount(0);
  await switchAccount(page, "Maya Chen");
  await link.click();
  await share.click();
  await page.getByLabel("Role for Leo Rivera").selectOption("EDITOR");
  await expect(page.getByText("Leo Rivera can now edit.")).toBeVisible();
  await page.keyboard.press("Escape");
  await switchAccount(page, "Leo Rivera");
  await link.click();
  await expect(share).toHaveCount(0);
  await page.getByLabel(title).fill(name + " revised");
  await page.getByLabel(body).fill("From Leo");
  await switchAccount(page, "Maya Chen");
  await link.click();
  await expect(page.getByLabel(body)).toHaveText("From Leo");
  await expect(page.getByLabel(title)).toHaveValue(name + " revised");
  await share.click();
  await page.getByLabel("Revoke access for Leo Rivera").click();
  await expect(page.getByText("Removed access for Leo Rivera.")).toBeVisible();
  await page.keyboard.press("Escape");
  await switchAccount(page, "Leo Rivera");
  await expect(page.getByRole("region", { name: "Document list" })).toBeVisible();
  await expect(link).toHaveCount(0);
  await page.goto(url);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("unavailable");
  await expect(page.getByLabel(body)).toHaveCount(0);
});

test("failed save blocks switching and retry persists the draft", async ({ page }) => {
  await create(page);
  await page.route("**/api/documents/*", route => route.request().method() === "PATCH"
    ? route.fulfill({ status: 503, json: { error: "Unavailable" } }) : route.continue());
  await page.getByLabel(title).fill("Keep these changes");
  await expect(page.getByText("Save failed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Switch demo account/ }).click();
  await page.getByRole("button", { name: /Leo Rivera/ }).click();
  await expect(page.getByText(/Unsaved changes/)).toBeVisible();
  await page.keyboard.press("Escape");
  const warning = page.waitForEvent("dialog");
  const leave = page.getByRole("link", { name: "Leave without saving" }).click();
  const dialog = await warning;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await leave;
  await expect(page.getByLabel(title)).toHaveValue("Keep these changes");
  await page.unroute("**/api/documents/*");
  await page.getByText("Retry save").click();
  await saved(page);
  await page.reload();
  await expect(page.getByLabel(title)).toHaveValue("Keep these changes");
});

test("serializes slow saves and does not mark a newer draft saved prematurely", async ({ page }) => {
  await create(page);
  let unblock!: () => void;
  const wait = new Promise<void>(resolve => { unblock = resolve; });
  const sent: string[] = [];
  await page.route("**/api/documents/*", async route => {
    if (route.request().method() === "PATCH") {
      sent.push(route.request().postDataJSON().title);
      if (sent.length === 1) await wait;
    }
    await route.continue();
  });
  await page.getByLabel(title).fill("One");
  await expect.poll(() => sent.length).toBe(1);
  await page.getByLabel(title).fill("Two");
  await page.waitForTimeout(850);
  expect(sent).toEqual(["One"]);
  await expect(page.getByText("Saving", { exact: true })).toBeVisible();
  unblock();
  await saved(page);
  expect(sent).toEqual(["One", "Two"]);
  await page.reload();
  await expect(page.getByLabel(title)).toHaveValue("Two");
});

test("expired session keeps edits until the same demo user signs back in", async ({ page, context }) => {
  await create(page);
  await context.clearCookies();
  await page.getByLabel(title).fill("Recovered after expiry");
  await page.getByLabel(title).press("Enter");
  await expect(page.getByLabel(body)).toBeFocused();
  await page.keyboard.type("Still here");
  await expect(page.getByText("Save failed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continue as Maya Chen and retry" }).click();
  await saved(page);
  await page.reload();
  await expect(page.getByLabel(title)).toHaveValue("Recovered after expiry");
  await expect(page.getByLabel(body)).toHaveText("Still here");
});
