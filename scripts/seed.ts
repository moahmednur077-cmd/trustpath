/** Creates (or resets) the four demo accounts. Usage: npm run seed */
import { seedDemo } from "../lib/server/seed";

seedDemo()
  .then((r) => {
    console.log(`Demo data ready: ${r.accounts} accounts, registry, documents, flags and a sample chat.`);
  })
  .catch((err) => {
    console.error("Seeding failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
