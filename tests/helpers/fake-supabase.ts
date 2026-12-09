/**
 * A tiny stand-in for the parts of supabase-js that TrustPath uses, backed by a real
 * (in-process) Postgres from PGlite and the real supabase/schema.sql. It lets the API
 * routes run end to end in tests without a Supabase project.
 */
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "node:fs";
import path from "node:path";

export class ConfigError extends Error {}

const JSON_COLUMNS = new Set(["reasons", "extracted"]);
type Result = { data: unknown; error: { message: string } | null };

function toParam(col: string, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (JSON_COLUMNS.has(col)) return JSON.stringify(v);
  if (Array.isArray(v)) return `{${v.map((x) => `"${String(x).replace(/"/g, '\\"')}"`).join(",")}}`;
  return v;
}

function normalizeRow(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
  return out;
}

function splitTop(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts;
}

class Query implements PromiseLike<Result> {
  private op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private cols = "*";
  private where: string[] = [];
  private params: unknown[] = [];
  private orderBy = "";
  private lim = "";
  private rows: Record<string, unknown>[] = [];
  private patch: Record<string, unknown> = {};
  private conflict = "";
  private returning = false;
  private singleRow = false;

  constructor(
    private db: PGlite,
    private table: string,
  ) {}

  private p(v: unknown) {
    this.params.push(v);
    return `$${this.params.length}`;
  }

  select(cols = "*") {
    if (this.op === "select") this.cols = cols;
    else this.returning = true;
    return this;
  }
  insert(rows: Record<string, unknown> | Record<string, unknown>[]) {
    this.op = "insert";
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  upsert(rows: Record<string, unknown> | Record<string, unknown>[], opts: { onConflict: string }) {
    this.op = "upsert";
    this.rows = Array.isArray(rows) ? rows : [rows];
    this.conflict = opts.onConflict;
    return this;
  }
  update(patch: Record<string, unknown>) {
    this.op = "update";
    this.patch = patch;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(col: string, v: unknown) {
    this.where.push(`${col} = ${this.p(v)}`);
    return this;
  }
  neq(col: string, v: unknown) {
    this.where.push(`${col} <> ${this.p(v)}`);
    return this;
  }
  in(col: string, vals: unknown[]) {
    this.where.push(vals.length ? `${col} = any(${this.p(vals)})` : "false");
    return this;
  }
  or(expr: string) {
    const term = (t: string): string => {
      const and = /^and\((.*)\)$/s.exec(t);
      if (and) return `(${splitTop(and[1]).map(term).join(" and ")})`;
      const [col, op, ...rest] = t.split(".");
      const val = rest.join(".");
      if (op === "eq") return `${col} = ${this.p(val)}`;
      if (op === "in") return `${col} = any(${this.p(val.slice(1, -1).split(","))})`;
      throw new Error(`Unsupported filter: ${t}`);
    };
    this.where.push(`(${splitTop(expr).map(term).join(" or ")})`);
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = ` order by ${col} ${opts?.ascending === false ? "desc nulls last" : "asc"}`;
    return this;
  }
  limit(n: number) {
    this.lim = ` limit ${n}`;
    return this;
  }
  single() {
    this.singleRow = true;
    return this;
  }

  private async run(): Promise<Result> {
    const w = this.where.length ? ` where ${this.where.join(" and ")}` : "";
    const ret = this.op === "select" ? "" : this.returning ? " returning *" : "";
    let sql: string;
    if (this.op === "select") {
      sql = `select ${this.cols} from public.${this.table}${w}${this.orderBy}${this.lim}`;
    } else if (this.op === "delete") {
      sql = `delete from public.${this.table}${w}`;
    } else if (this.op === "update") {
      const sets = Object.entries(this.patch).map(([k, v]) => `${k} = ${this.p(toParam(k, v))}`);
      sql = `update public.${this.table} set ${sets.join(", ")}${w}${ret}`;
    } else {
      const keys = [...new Set(this.rows.flatMap((r) => Object.keys(r)))];
      const values = this.rows.map((r) => `(${keys.map((k) => (k in r ? this.p(toParam(k, r[k])) : "default")).join(", ")})`);
      sql = `insert into public.${this.table} (${keys.join(", ")}) values ${values.join(", ")}`;
      if (this.op === "upsert") {
        const sets = keys.filter((k) => k !== this.conflict).map((k) => `${k} = excluded.${k}`);
        sql += ` on conflict (${this.conflict}) do update set ${sets.join(", ")}`;
      }
      sql += ret;
    }
    try {
      const res = await this.db.query<Record<string, unknown>>(sql, this.params);
      const rows = res.rows.map(normalizeRow);
      if (this.singleRow) return rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: "no rows" } };
      return { data: this.op === "select" || this.returning ? rows : null, error: null };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  }

  then<T1 = Result, T2 = never>(ok?: ((v: Result) => T1 | PromiseLike<T1>) | null, bad?: ((r: unknown) => T2 | PromiseLike<T2>) | null) {
    return this.run().then(ok, bad);
  }
}

export interface FakeBackend {
  db: PGlite;
  admin: () => unknown;
  anonServer: () => unknown;
  storage: Map<string, Buffer>;
}

export async function createFakeBackend(): Promise<FakeBackend> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create extension if not exists pgcrypto;
    create schema auth; create schema storage;
    create table auth.users (instance_id uuid, id uuid primary key default gen_random_uuid(), aud text, role text, email text unique,
      encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
      created_at timestamptz, updated_at timestamptz, confirmation_token text, recovery_token text, email_change text, email_change_token_new text);
    create table auth.identities (id uuid primary key, user_id uuid, provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
    create table storage.buckets (id text primary key, name text, public boolean);
  `);
  // Tables only. The app's own seed code (not the SQL seed) is what the tests exercise.
  const sql = fs.readFileSync(path.join(__dirname, "../../supabase/schema.sql"), "utf8");
  await db.exec(sql.split("-- BEGIN GENERATED SEED")[0]);

  const storage = new Map<string, Buffer>();

  const auth = {
    admin: {
      async listUsers() {
        const r = await db.query<{ id: string; email: string }>("select id, email from auth.users");
        return { data: { users: r.rows }, error: null };
      },
      async createUser(a: { email: string; password: string }) {
        try {
          const r = await db.query<{ id: string; email: string }>(
            "insert into auth.users (email, encrypted_password, aud, role) values ($1, $2, 'authenticated', 'authenticated') returning id, email",
            [a.email, a.password],
          );
          return { data: { user: r.rows[0] }, error: null };
        } catch {
          return { data: { user: null }, error: { message: "User already registered" } };
        }
      },
      async updateUserById(id: string, a: { password?: string }) {
        if (a.password) await db.query("update auth.users set encrypted_password = $1 where id = $2", [a.password, id]);
        return { data: {}, error: null };
      },
      async deleteUser(id: string) {
        await db.query("delete from auth.users where id = $1", [id]);
        return { data: {}, error: null };
      },
    },
    async getUser(token: string) {
      if (!token.startsWith("tok:")) return { data: { user: null }, error: { message: "bad token" } };
      const r = await db.query<{ id: string; email: string }>("select id, email from auth.users where id = $1", [token.slice(4)]);
      return r.rows[0] ? { data: { user: r.rows[0] }, error: null } : { data: { user: null }, error: { message: "no user" } };
    },
    async signInWithPassword(c: { email: string; password: string }) {
      const r = await db.query<{ id: string }>("select id from auth.users where email = $1 and encrypted_password = $2", [c.email, c.password]);
      if (!r.rows[0]) return { data: { session: null }, error: { message: "Invalid login credentials" } };
      return { data: { session: { access_token: `tok:${r.rows[0].id}`, refresh_token: `ref:${r.rows[0].id}` } }, error: null };
    },
  };

  const client = {
    auth,
    from: (table: string) => new Query(db, table),
    storage: {
      from: () => ({
        async upload(p: string, bytes: Uint8Array) {
          storage.set(p, Buffer.from(bytes));
          return { data: { path: p }, error: null };
        },
        async download(p: string) {
          const b = storage.get(p);
          return b ? { data: new Blob([new Uint8Array(b)]), error: null } : { data: null, error: { message: "not found" } };
        },
        async remove(paths: string[]) {
          paths.forEach((x) => storage.delete(x));
          return { data: [], error: null };
        },
      }),
    },
  };

  return { db, admin: () => client, anonServer: () => client, storage };
}
