const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const mirror = process.env.SCENARIO === "mirror";
const id = "ui-" + Date.now();
async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  fs.mkdirSync("exports", { recursive: true });
  try {
    async function open(role, width) {
      const p = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 820 },
      });
      p.setDefaultTimeout(13000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      await p.goto(base + "/#/" + id + "/contacts");
      await p.getByRole("button", { name: role, exact: true }).click();
      if (role === "pilot") {
        await p.waitForTimeout(1250);
        await p.screenshot({ path: "exports/login.png" });
      }
      await p
        .locator("#password")
        .fill(process.env[role.toUpperCase() + "_PASSWORD"]);
      await p.getByText("Open console").click();
      await p.locator(".command").waitFor();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      return p;
    }
    const [pilot, relay, science] = await Promise.all([
      open("pilot", 1366),
      open("relay", 390),
      open("scientist", 1366),
    ]);
    const click = (p, label) =>
      p.getByText(label, { exact: true }).first().click();
    await click(pilot, "Launch dive");
    await pilot.getByRole("button", { name: "Send TX" }).waitFor();
    await pilot.getByText(/Recommended/).waitFor();
    await click(pilot, "Set chance");
    await pilot.getByText(/Recommended . WAIT/).waitFor();
    await click(pilot, "Reset");
    await pilot.getByText(/Recommended . TX/).waitFor();
    await pilot.screenshot({ path: "exports/contacts.png" });
    await pilot.route("**/api/dive/" + id, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await route.fetch();
      await route.abort();
      await pilot.unroute("**/api/dive/" + id);
    });
    await click(pilot, "Send TX");
    await click(pilot, "Retry send from v1");
    await pilot.getByText(/Accepted . send/).waitFor();
    await relay.getByText("Report received").waitFor();
    await relay.screenshot({ path: "exports/relay.png" });
    await click(relay, "Report received");
    await pilot
      .locator(".command")
      .getByText(mirror ? /R2/ : /W2/)
      .waitFor();
    console.log("PASS pilot to mobile relay, live receipt", id);
    await click(pilot, "Black box");
    await click(pilot, "v2");
    await pilot.getByText("Awaiting receipt · TX").waitFor();
    await click(pilot, "Contacts");
    assert.equal(await pilot.locator(".command button").count(), 0);
    await click(pilot, "Return to live");
    await pilot.getByText("Wait", { exact: true }).waitFor();
    console.log("PASS read-only history and live return");
    for (const cmd of (mirror
      ? require("../data/passage.json")
      : require("../data/drift.json")
    ).slice(3)) {
      const p =
        cmd.action === "resolve"
          ? relay
          : cmd.action === "publish"
            ? science
            : pilot;
      await p.reload();
      const label =
        cmd.action === "resolve"
          ? "Report " + cmd.outcome
          : cmd.action === "send"
            ? "Send " + cmd.packet
            : cmd.action === "wait"
              ? "Wait"
              : "Publish finding";
      await click(p, label);
      await p.getByRole("status").filter({ hasText: "Accepted" }).waitFor();
    }
    await click(science, "Signal room");
    await science
      .getByText(mirror ? "Ambiguous" : "Delayed", { exact: true })
      .waitFor();
    if (mirror) {
      await science.locator(".explanation select").selectOption({ index: 1 });
    }
    await science.screenshot({
      path: mirror ? "exports/mirror.png" : "exports/signal.png",
    });
    await science.locator(".tools select").selectOption("B");
    await science.getByText("Insufficient", { exact: true }).waitFor();
    await science.locator(".tools select").selectOption("");
    const download = science.waitForEvent("download");
    await click(science, "Export JSON");
    const file = await download;
    const data = JSON.parse(fs.readFileSync(await file.path()));
    assert.equal(data.events.length, mirror ? 11 : 20);
    assert.equal(data.state.score.total, mirror ? 72 : 107);
    assert.equal(data.state.science.verdict, mirror ? "Ambiguous" : "Delayed");
    await science.reload();
    await science
      .getByText(mirror ? "Ambiguous" : "Delayed", { exact: true })
      .waitFor();
    const persisted = await science.evaluate(async (id) => {
      const r = await fetch("/api/dive/" + id + "/export", {
        headers: { Authorization: "Bearer " + sessionStorage.token },
      });
      if (!r.ok) throw Error("Failed to reopen dive");
      return r.json();
    }, id);
    assert.deepEqual(persisted, data);
    fs.writeFileSync("exports/" + id + ".json", JSON.stringify(data, null, 2));
    assert.deepEqual(errors, []);
    console.log("PASS publication, omission preview and export", id);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
