const fs = require("node:fs");
const assert = require("node:assert/strict");
async function check() {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = "/nereid_restore";
  const c = new (require("pg").Client)(url.href);
  await c.connect();
  try {
    for (const id of process.argv.slice(2)) {
      const {
        rows: [row],
      } = await c.query("select catalogue,state from dive where id=$1", [id]);
      const frozen = JSON.parse(row.catalogue);
      const { rows: events } = await c.query(
        "select version,actor,command::json,snapshot::json,response::json from decision where dive=$1 order by version",
        [id],
      );
      assert.deepEqual(events.at(-1).snapshot, JSON.parse(row.state));
      assert.match(id, /^[a-z0-9-]{1,40}$/);
      fs.writeFileSync(
        "exports/restored-" + id + ".json",
        JSON.stringify({ frozen, events }),
      );
    }
  } finally {
    await c.end();
  }
}
check();
