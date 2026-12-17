import { test, expect, type Page, type TestInfo } from "@playwright/test";
import sharp from "sharp";
import { DatabaseSync } from "node:sqlite";

const TEST_DB = ".data/test.sqlite";
const SECRETS = /secret-setup|private-prompt|hidden-name/;

async function inspect(page: Page, info: TestInfo, stage: string) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await page.screenshot({
    fullPage: true,
    path: info.outputPath(stage + ".png"),
  });
}
function solid(width: number, height: number, background: string) {
  return sharp({ create: { width, height, channels: 3, background } });
}
async function create(page: Page, info: TestInfo) {
  await page.goto("/create");
  await page.getByLabel("Your question").fill("Which feels easier to read?");
  for (const [i, name] of ["A", "B"].entries()) {
    const buffer = await solid(600, 420, i ? "#277566" : "#e7764d")
      .png()
      .toBuffer();
    const input = page.getByLabel("Screenshot " + name);
    const file = {
      name: "hidden-name-" + name + ".png",
      mimeType: "image/png",
      buffer,
    };
    await input.setInputFiles(file);
    await expect(page.getByAltText("Preview " + name)).toBeVisible();
    if (!i) {
      await page.getByRole("button", { name: "Remove A" }).click();
      await expect(page.getByAltText("Preview A")).toHaveCount(0);
      await input.setInputFiles(file);
      await expect(page.getByAltText("Preview A")).toBeVisible();
    }
    await page.locator("[name=label" + i + "]").fill("secret-setup-" + name);
    await page.locator("[name=prompt" + i + "]").fill("private-prompt-" + name);
  }
  await inspect(page, info, "creator");
  await page.getByRole("button", { name: "Create poll" }).click();
  await expect(page).toHaveURL(/\/p\/[a-f0-9]{48}$/);
  await expect(page.getByText(/0 votes · Closes/)).toBeVisible();
  return page.url();
}
function visitorPage(page: Page, info: TestInfo) {
  return page
    .context()
    .browser()!
    .newPage({
      viewport: page.viewportSize(),
      isMobile: info.project.use.isMobile,
      hasTouch: info.project.use.hasTouch,
      reducedMotion: "reduce",
    });
}
/** Moves focus with Tab only, as a keyboard user would. */
async function tabTo(page: Page, name: string) {
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    const label = await page.evaluate(
      () => document.activeElement?.textContent ?? ""
    );
    if (label.includes(name)) return;
  }
  throw Error(name + " is not reachable with Tab");
}
/** Touch taps on phones and tablets; desktop uses the A shortcut or Tab and Enter. */
async function vote(page: Page, info: TestInfo, letter: "A" | "B") {
  const button = page.getByRole("button", { name: "Vote for " + letter });
  if (info.project.use.hasTouch) return button.tap();
  if (letter === "A") return page.keyboard.press("a");
  await tabTo(page, "Vote for B");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
}
/** Calls the poll API from inside the page, using that browser's cookie. */
function call(
  page: Page,
  id: string,
  method: string,
  headers: Record<string, string> = { "X-BlindUI": "1" }
) {
  return page.evaluate(
    async ([id, method, headers]) => {
      const res = await fetch("/api/polls/" + id, {
        method,
        headers,
        cache: "no-store",
      });
      return { status: res.status, body: await res.json() };
    },
    [id, method, headers] as const
  );
}
function rows(id: string) {
  const db = new DatabaseSync(TEST_DB);
  try {
    const count = (sql: string) =>
      Number((db.prepare(sql).get(id) as { n: number }).n);
    return {
      polls: count("SELECT COUNT(*) n FROM polls WHERE id=?"),
      votes: count("SELECT COUNT(*) n FROM votes WHERE poll_id=?"),
    };
  } finally {
    db.close();
  }
}

test("Create, share, vote anonymously, reload, reveal, export and delete", async ({
  page,
}, info) => {
  await page
    .context()
    .grantPermissions(["clipboard-read", "clipboard-write"]);
  const url = await create(page, info);
  const id = url.split("/").at(-1)!;

  // Share: the copied link is the opaque poll URL and reveals nothing.
  await page.getByRole("button", { name: "Copy poll link" }).click();
  await expect(page.getByText("Poll link copied.")).toBeVisible();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  expect(shared).toBe(url);
  expect(new URL(shared).pathname).toMatch(/^\/p\/[a-f0-9]{48}$/);
  expect(shared).not.toMatch(/feels|easier|secret|private|hidden/i);

  const visitor = await visitorPage(page, info);
  try {
    // Anonymous ballot: neither the HTML nor the API payload leaks setups.
    const api = visitor.waitForResponse(
      (r) =>
        r.url().endsWith("/api/polls/" + id) && r.request().method() === "GET"
    );
    const response = await visitor.goto(shared);
    expect(await response!.text()).not.toMatch(SECRETS);
    const ballot = await (await api).json();
    expect(JSON.stringify(ballot)).not.toMatch(SECRETS);
    expect(ballot.owner).toBe(false);
    expect(ballot.picked).toBeNull();
    for (const option of ballot.options)
      expect(Object.keys(option)).toEqual(["image"]);
    await expect(
      visitor.getByText("Which feels easier to read?")
    ).toBeVisible();
    await expect(visitor.getByText(SECRETS)).toHaveCount(0);
    await expect(
      visitor.getByRole("button", { name: /Delete poll/ })
    ).toHaveCount(0);
    await inspect(visitor, info, "ballot");

    // Failure paths before voting: forged, invalid and non-owner requests.
    expect(
      (await call(visitor, id, "POST", { "X-Choice": "0" })).status
    ).toBe(403);
    expect(
      (await call(visitor, id, "POST", { "X-BlindUI": "1", "X-Choice": "2" }))
        .status
    ).toBe(400);
    expect((await call(visitor, id, "DELETE")).status).toBe(404);
    expect(rows(id)).toEqual({ polls: 1, votes: 0 });

    // Vote by keyboard on desktop and by tap on touch devices.
    await vote(visitor, info, "A");
    await expect(visitor.getByText(/1 vote · Closes/)).toBeVisible();
    await expect(visitor.getByLabel("Your vote")).toHaveCount(1);
    await expect(visitor.getByText(/private-prompt/)).toHaveCount(2);

    // Duplicate votes keep the first choice and the total.
    await visitor.keyboard.press("b");
    const again = await call(visitor, id, "POST", {
      "X-BlindUI": "1",
      "X-Choice": "1",
    });
    expect(again.status).toBe(200);
    expect(again.body.picked).toBe(0);
    expect(
      again.body.options.reduce((n: number, o: { count: number }) => n + o.count, 0)
    ).toBe(1);
    expect(rows(id)).toEqual({ polls: 1, votes: 1 });

    // Reload keeps the reveal for this browser but never the owner controls.
    await visitor.reload();
    await expect(visitor.getByText(/1 vote · Closes/)).toBeVisible();
    await expect(visitor.getByText(/private-prompt/)).toHaveCount(2);
    await expect(visitor.getByText(/secret-setup-A/)).toBeVisible();
    await expect(
      visitor.getByRole("button", { name: /Delete poll/ })
    ).toHaveCount(0);
    await inspect(visitor, info, "reveal");

    // Creator sees the vote after refresh and after a full reload.
    await page.getByRole("button", { name: "Refresh results" }).click();
    await expect(page.getByText(/1 vote · Closes/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/1 vote · Closes/)).toBeVisible();
    await expect(page.getByText("YOUR POLL", { exact: true })).toBeVisible();
    await inspect(page, info, "results");

    await page.getByLabel("Optional export credit").fill("@studio");
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export PNG" }).click();
    const file = await downloading;
    expect((await sharp(await file.path()).metadata()).width).toBe(1440);

    // Cancelling the confirmation keeps the poll.
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("button", { name: "Delete poll" }).click();
    await expect(page.getByText(/1 vote · Closes/)).toBeVisible();
    expect(rows(id)).toEqual({ polls: 1, votes: 1 });

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete poll" }).click();
    await expect(page.getByText("Poll deleted.")).toBeVisible();
    expect(rows(id)).toEqual({ polls: 0, votes: 0 });
    await visitor.reload();
    await expect(visitor.locator("main").getByRole("alert")).toContainText("expired");
    await page.reload();
    await expect(page.locator("main").getByRole("alert")).toContainText("expired");
    expect((await call(page, id, "DELETE")).status).toBe(404);
  } finally {
    await visitor.close();
  }
});

test("Expiry rejects late votes and removes stored data", async ({
  page,
}, info) => {
  const url = await create(page, info);
  const id = url.split("/").at(-1)!;
  const visitor = await visitorPage(page, info);
  try {
    await visitor.goto(url);
    await expect(
      visitor.getByRole("button", { name: "Vote for B" })
    ).toBeVisible();
    const db = new DatabaseSync(TEST_DB);
    try {
      db.prepare("UPDATE polls SET expires=0 WHERE id=?").run(id);
    } finally {
      db.close();
    }
    await vote(visitor, info, "B");
    await expect(visitor.locator("main").getByRole("alert")).toContainText("expired");
    await expect(visitor.getByText(SECRETS)).toHaveCount(0);
    await inspect(visitor, info, "expired");
    expect(rows(id)).toEqual({ polls: 0, votes: 0 });
    await page.reload();
    await expect(page.locator("main").getByRole("alert")).toContainText("expired");
  } finally {
    await visitor.close();
  }
});

test("Demo marks sample data, votes by keyboard or tap and sends nothing", async ({
  page,
}, info) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" || r.url().includes("/api/")) writes.push(r.url());
  });
  await page.goto("/");
  await expect(page.getByText(/DEMO POLL/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Vote for A" })
  ).toBeVisible();
  // Reduced motion removes transitions on interactive controls.
  expect(
    await page
      .getByRole("button", { name: "Vote for B" })
      .evaluate((el) => getComputedStyle(el).transitionDuration)
  ).toMatch(/^0s(, 0s)*$/);
  await inspect(page, info, "demo-ballot");
  await vote(page, info, "B");
  await expect(page.getByText(/99 sample votes plus your choice/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "design B"
  );
  await inspect(page, info, "demo-reveal");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Vote for A" })).toBeVisible();
  expect(writes).toEqual([]);
});

test("Creator rejects unsupported files and unknown links fail safely", async ({
  page,
}, info) => {
  await page.goto("/create");
  await page.getByLabel("Screenshot A").setInputFiles({
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: await solid(40, 40, "#222222").jpeg().toBuffer(),
  });
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Choose a PNG or WebP up to 4 MB."
  );
  await page.getByLabel("Screenshot B").setInputFiles({
    name: "wide.png",
    mimeType: "image/png",
    buffer: await solid(5000, 10, "#222222").png().toBuffer(),
  });
  await expect(page.getByText("Maximum 6 megapixels")).toBeVisible();
  await expect(page.getByRole("img", { name: /Preview/ })).toHaveCount(0);
  await inspect(page, info, "creator-errors");
  await page.getByRole("button", { name: "Create poll" }).click();
  await expect(page).toHaveURL(/\/create$/);

  await page.goto("/p/" + "0".repeat(48));
  await expect(page.locator("main").getByRole("alert")).toContainText("does not exist");
  await page.goto("/p/not-a-poll");
  await expect(page.locator("main").getByRole("alert")).toContainText("does not exist");
});
