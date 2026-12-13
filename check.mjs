import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import fs from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite({ extensions: { postgis } });
const read = (f) => fs.readFileSync(f, "utf8");
await pg.exec(read("schema.sql"));
const network = read("web/network.json");
for (let q of read("load.sql")
  .split(";")
  .filter((x) => x.trim()))
  await pg.query(q, [network]);
const sum = await pg.query("select count(*) n from flightscope.route");
assert.equal(sum.rows[0].n, JSON.parse(network).routes.length);
const x = await pg.query(
  "select st_distancesphere(a.location,b.location)/1000 km from flightscope.airport a, flightscope.airport b where a.code='CGK' and b.code='HND'",
);
assert(Math.abs(x.rows[0].km - 5784) < 2);
console.log(sum.rows, x.rows);
await pg.close();
