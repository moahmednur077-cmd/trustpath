import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType, type ZodTypeDef } from "zod";
import { admin, ConfigError } from "@/lib/supabase/admin";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface AuthedUser {
  id: string;
  email: string;
}

export interface Ctx<P = Record<string, string>> {
  req: NextRequest;
  user: AuthedUser;
  params: P;
}

export async function getUser(req: Request): Promise<AuthedUser | null> {
  const header = req.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}

type Handler<P> = (ctx: Ctx<P>) => Promise<unknown>;

/**
 * Wraps a route handler: authenticates the caller, turns every failure into a
 * friendly JSON message (never raw errors) and serializes the result.
 */
export function handle<P = Record<string, string>>(fn: Handler<P>, opts: { auth?: boolean } = {}) {
  const needsAuth = opts.auth ?? true;
  return async (req: NextRequest, routeCtx: { params: Promise<P> }): Promise<Response> => {
    try {
      const params = routeCtx?.params ? await routeCtx.params : ({} as P);
      let user = null as AuthedUser | null;
      if (needsAuth) {
        user = await getUser(req);
        if (!user) throw new ApiError(401, "Please sign in to continue.");
      }
      const result = await fn({ req, user: user as AuthedUser, params });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (err) {
      if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
      if (err instanceof ConfigError) return NextResponse.json({ error: err.message }, { status: 503 });
      if (err instanceof ZodError) {
        return NextResponse.json({ error: err.issues[0]?.message ?? "Some details look wrong. Please check and try again." }, { status: 400 });
      }
      console.error("[api]", err);
      return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}

export async function parseJson<T>(req: Request, schema: ZodType<T, ZodTypeDef, unknown>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "We couldn't read that request. Please try again.");
  }
  return schema.parse(body);
}

export function requireDemoMode() {
  if (process.env.DEMO_MODE !== "true") {
    throw new ApiError(403, "Demo mode is switched off on this server.");
  }
}
