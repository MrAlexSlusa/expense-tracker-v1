const { expect } = require("@playwright/test");

let counter = 0;

/**
 * A unique address per call, so tests never collide on the unique email column.
 * example.com, not example.test: Pydantic's EmailStr rejects the reserved
 * special-use TLDs (.test, .invalid, .localhost) with a 422.
 */
function freshEmail() {
  counter += 1;
  return `e2e-${Date.now()}-${counter}@example.com`;
}

const PASSWORD = "e2e-password-2026";

/** Signs up, landing straight on the app screen. */
async function signUp(page, email = freshEmail()) {
  await page.goto("./");
  await expect(page.locator("#auth-screen")).toBeVisible();

  await page.locator("#switch-link").click();
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#auth-submit").click();

  // Nothing stands between signing up and the app: the account is created
  // with a starter set of categories already in place.
  await expect(page.locator("#app-screen")).toBeVisible();
  return { email, password: PASSWORD };
}

/*
 * The amount field. The sheet draws the same input everywhere, but what drives
 * it depends on the pointer (CAN_TYPE in app.js): a mouse types into it and
 * gets no keypad, a touch screen taps the keys and the field is read-only.
 * These three cover both, so a test can say "40" and mean it either way.
 */

async function typeAmount(page, digits) {
  if (await page.locator(".keypad").count()) {
    for (const key of String(digits).split("")) {
      await page.locator(`.key[data-value="${key}"]`).click();
    }
    return;
  }
  await page.locator("#amount-input").click();
  await page.keyboard.type(String(digits));
}

async function clearAmount(page) {
  const field = page.locator("#amount-input");
  if (await page.locator(".keypad").count()) {
    const held = await field.inputValue();
    for (let i = 0; i < held.length; i++) {
      await page.locator('.key[data-value="\u232b"]').click();
    }
    return;
  }
  await field.fill("");
}

/** What the sheet is showing, symbol and all - "$40", "100 lei". */
async function amountShown(page) {
  const field = page.locator(".keypad-amount");
  const symbol = (await field.locator(".amount-sym").innerText()).trim();
  const value = await field.locator(".amount-input").inputValue();
  const classes = (await field.getAttribute("class")) || "";
  return classes.includes("is-suffix") ? `${value} ${symbol}` : `${symbol}${value}`;
}

/** Reads a value from the page's own storage. */
function storage(page, area, key) {
  return page.evaluate(([a, k]) => window[a].getItem(k), [area, key]);
}

/*
 * Profile is reached by the button in the corner on a phone, and by its own
 * row in the rail on a laptop - where that corner button does not exist,
 * because the row already says the same thing. Tests say "open Profile".
 */
const openProfileTab = async (page) => {
  const corner = page.locator('[data-action="go-profile"]').first();
  if (await corner.isVisible()) return corner.click();
  return page.locator('.tab[data-value="profile"]').click();
};

module.exports = {
  freshEmail, signUp, storage, openProfileTab, PASSWORD,
  typeAmount, clearAmount, amountShown,
};
