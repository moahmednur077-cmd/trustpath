import { handle, requireDemoMode } from "@/lib/server/api";
import { seedDemo } from "@/lib/server/seed";

export const maxDuration = 60;

export const POST = handle(
  async () => {
    requireDemoMode();
    await seedDemo();
    return { ok: true };
  },
  { auth: false },
);
