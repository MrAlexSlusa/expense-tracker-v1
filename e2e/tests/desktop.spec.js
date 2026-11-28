const { test, expect } = require("@playwright/test");
const { signUp } = require("./helpers");

/*
 * What a laptop gets that a phone does not.
 *
 * The add sheet is drawn two ways, chosen once at load from the pointer the
 * device has (CAN_TYPE in app.js): thumbs get the keypad and a read-only
 * figure, a mouse and keyboard get a field you type into and no keypad at all.
 * Playwright's Desktop Chrome is the second of those, so this file covers that
 * half; the first is covered everywhere the keypad is still clicked.
 *
 * None of it can be checked without a browser: it is a media query, a focus
 * call and a key handler, and all three are only real once something lays the
 * page out and presses a key.
 */

test("the amount is typed, and no keypad is drawn to click instead", async ({ page }) => {
  await signUp(page);
  await page.locator(".fab").click();

  await expect(page.locator(".keypad")).toHaveCount(0);
  // Logging a payment is open-and-type: the field already has the caret.
  await expect(page.locator("#amount-input")).toBeFocused();

  // A comma is the decimal key on a European keyboard, so it means what the
  // dot means. Letters are not part of an amount at all.
  await page.keyboard.type("12,50");
  await expect(page.locator("#amount-input")).toHaveValue("12.50");
  await page.keyboard.type("abc9");
  await expect(page.locator("#amount-input")).toHaveValue("12.50");
});

test("Enter saves what was typed, Escape throws it away", async ({ page }) => {
  await signUp(page);

  await page.locator(".fab").click();
  await page.keyboard.type("31");
  await page.keyboard.press("Enter");
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator(".tx-row").first().locator(".tx-amount")).toHaveText("$31");

  await page.locator(".fab").click();
  await page.keyboard.type("99");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator(".tx-row")).toHaveCount(1);
});

test("every category is on screen at once, with nothing to scroll sideways", async ({ page }) => {
  await signUp(page);

  // Twice the starter set, which is the point: six fit in a row on a phone by
  // scrolling, and scrolling a row sideways is what a mouse cannot do.
  await page.evaluate(async () => {
    const token = localStorage.getItem("expense_tracker_token");
    for (const name of ["Health", "Coffee", "Clothes", "Travel", "Gifts", "Sports"]) {
      await fetch(`${window.API_BASE_URL}/api/budget/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name }),
      });
    }
  });
  await page.reload();
  await expect(page.locator("#app-screen")).toBeVisible();

  await page.locator(".fab").click();
  const row = page.locator(".cat-pill-row");
  await expect(row.locator(".cat-pill")).toHaveCount(12);

  const box = await row.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(box.scroll).toBe(box.client);
});

test("a day chosen in the picker lights the picker, not Today", async ({ page }) => {
  await signUp(page);
  await page.locator(".fab").click();

  const todayChip = page.locator(".date-chip").first();
  const field = page.locator("#add-date");
  await expect(todayChip).toHaveClass(/is-selected/);

  const moved = new Date(await field.inputValue());
  moved.setUTCDate(moved.getUTCDate() + (moved.getUTCDate() > 3 ? -3 : 3));
  await field.fill(moved.toISOString().slice(0, 10));

  await expect(field).toHaveClass(/is-selected/);
  await expect(todayChip).not.toHaveClass(/is-selected/);
});

test("the tabs are a rail, and the corner button it replaces is gone", async ({ page }) => {
  await signUp(page);

  await expect(page.locator('[data-action="go-profile"]')).toBeHidden();
  await page.locator('.tab[data-value="profile"]').click();
  await expect(page.locator(".identity")).toBeVisible();
});
