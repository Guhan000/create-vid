import { readFile, writeFile } from 'node:fs/promises';
// Keep this Worker's generated bindings separate from the video Worker's globals.
const path = new URL('../workers/credit-scheduler-env.d.ts', import.meta.url);
const source = await readFile(path, 'utf8');
if (!source.includes('export type { CreditSchedulerEnv };')) {
  await writeFile(path, source + '\nexport type { CreditSchedulerEnv };\n');
}
