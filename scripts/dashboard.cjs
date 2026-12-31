const { chromium } = require("playwright-core");
async function capture() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const origin = "http://127.0.0.1:3100";
    const page = await browser.newPage({
      viewport: { width: 1380, height: 1100 },
    });
    const response = await page.request.post(origin + "/login", {
      data: { user: "admin", password: process.env.GRAFANA_PASSWORD },
    });
    if (!response.ok()) throw Error("Dashboard authentication failed");
    await page.goto(
      origin + "/d/nereid/network?orgId=1&from=now-30m&to=now&kiosk",
    );
    await page
      .getByText("API reachability", { exact: true })
      .first()
      .waitFor({ timeout: 13000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: "ops/browser/dashboard.png" });
  } finally {
    await browser.close();
  }
}
capture();
