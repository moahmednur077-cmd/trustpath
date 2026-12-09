import { anonServer } from "@/lib/supabase/admin";
import { ApiError, handle, parseJson, requireDemoMode } from "@/lib/server/api";
import { demoLoginSchema } from "@/lib/schemas";
import { DEMO_PASSWORD, demoByKey } from "@/lib/core/demo-data";
import { isDemoSeeded, seedDemo } from "@/lib/server/seed";

export const POST = handle(
  async ({ req }) => {
    requireDemoMode();
    const { key } = await parseJson(req, demoLoginSchema);
    const account = demoByKey(key);
    if (!account) throw new ApiError(404, "We don't know that demo account.");

    // First use on a fresh project: set the demo data up automatically.
    if (!(await isDemoSeeded())) await seedDemo();

    const { data, error } = await anonServer().auth.signInWithPassword({ email: account.email, password: DEMO_PASSWORD });
    if (error || !data.session) {
      // The account may have been removed. Rebuild and try once more.
      await seedDemo();
      const retry = await anonServer().auth.signInWithPassword({ email: account.email, password: DEMO_PASSWORD });
      if (retry.error || !retry.data.session) throw new ApiError(502, "We couldn't open the demo account. Please try again.");
      return { access_token: retry.data.session.access_token, refresh_token: retry.data.session.refresh_token };
    }
    return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
  },
  { auth: false },
);
