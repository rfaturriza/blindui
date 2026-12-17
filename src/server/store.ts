import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type Option = { label: string; prompt: string; image: string };
export type Poll = {
  id: string;
  question: string;
  owner: string;
  expires: number;
  options: [Option, Option];
};
type Action = "create" | "read" | "vote" | "delete";
type Params = {
  action: Action;
  id: string;
  actor: string;
  choice?: number;
  poll?: Poll;
};
export type Snapshot = {
  poll: Poll;
  counts: [number, number];
  picked: number | null;
};
let local: DatabaseSync | undefined;
function database() {
  if (local) return local;
  const path = process.env.BLINDUI_DB || resolve(".data", "blindui.sqlite");
  if (path !== ":memory:")
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS polls(id TEXT PRIMARY KEY,owner TEXT NOT NULL,expires INTEGER NOT NULL,payload TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS expiry ON polls(expires);
 CREATE TABLE IF NOT EXISTS votes(
 poll_id TEXT REFERENCES polls(id) ON DELETE CASCADE,actor TEXT NOT NULL,
 choice INTEGER NOT NULL CHECK(choice IN (0,1)), PRIMARY KEY(poll_id,actor));
 `);
  local = db;
  return db;
}
function runLocal({
  action,
  id,
  actor,
  choice,
  poll,
}: Params): Snapshot | "deleted" | null {
  const db = database();
  const now = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM polls WHERE expires <= ?").run(now);
    if (action === "create" && poll)
      db.prepare("INSERT INTO polls VALUES (?,?,?,?)").run(
        id,
        actor,
        poll.expires,
        JSON.stringify(poll)
      );
    if (action === "delete") {
      const deleted = db
        .prepare("DELETE FROM polls WHERE id=? AND owner=?")
        .run(id, actor);
      if (!deleted.changes) return null;
      return "deleted";
    }
    const row = db.prepare("SELECT payload FROM polls WHERE id=?").get(id);
    if (!row) return null;
    if (action === "vote")
      db.prepare(
        "INSERT INTO votes VALUES(?,?,?) ON CONFLICT(poll_id,actor) DO NOTHING"
      ).run(id, actor, choice!);
    const stats = db
      .prepare(
        "SELECT COUNT(*)-coalesce(sum(choice),0) a,coalesce(sum(choice),0) b,max(case when actor=? then choice end) picked FROM votes WHERE poll_id=?"
      )
      .get(actor, id)!;
    return {
      poll: JSON.parse(String(row.payload)),
      counts: [Number(stats.a), Number(stats.b)],
      picked: stats.picked === null ? null : Number(stats.picked),
    };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    if (db.isTransaction) db.exec("COMMIT");
  }
}

export async function store(
  input: Params
): Promise<Snapshot | "deleted" | null> {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url && !key) return runLocal(input);
  if (!url || !key) throw Error("Incomplete storage configuration");
  const res = await fetch(new URL("/rest/v1/rpc/blindui_poll", url), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: "Bearer " + key,
    },
    body: JSON.stringify({ request: input }),
    cache: "no-store",
  });
  if (!res.ok) throw Error("Database request failed");
  return res.json();
}
