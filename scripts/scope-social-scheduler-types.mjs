import { readFile, writeFile } from "node:fs/promises";

// Keep generated bindings module-scoped and importable by this Worker.
const path = new URL("../workers/social-scheduler-env.d.ts", import.meta.url);
const source = await readFile(path, "utf8");
if (!source.includes("export type { SocialSchedulerEnv };")) {
  await writeFile(path, `${source}\nexport type { SocialSchedulerEnv };\n`);
}
