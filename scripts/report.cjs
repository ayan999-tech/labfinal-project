const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
async function render() {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    await p.goto(pathToFileURL("ops/report.html").href);
    await p.emulateMedia({ media: "print" });
    const gaps = await p.evaluate(() =>
      Array.from(
        document.querySelectorAll("footer"),
        (f) =>
          f.getBoundingClientRect().top -
          f.previousElementSibling.getBoundingClientRect().bottom,
      ),
    );
    console.log("Space above footers", gaps);
    if (gaps.some((n) => n < 0)) throw Error("Report overflow");
    await p.pdf({
      path: "241872.pdf",
      preferCSSPageSize: true,
      printBackground: true,
    });
  } finally {
    await b.close();
  }
}
render();
