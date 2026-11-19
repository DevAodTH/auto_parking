// Id of the running server, which browsers compare to know when to reset their demo data (see BootSync).
// Kept out of the "use server" actions file on purpose, and only boot-actions.ts imports it, so it
// never reaches a client bundle. Browsers compare it through getBootId() and syncBootId() in store.ts.
//
// On Vercel one deployment runs as many server instances that start and stop on their own. A random id per
// instance would differ between them and reset every browser again and again, so there the id is the
// deployment's: all instances agree and the data resets only when a new deployment goes live. Anywhere else
// (a local run) it is a random id per process, so a restart resets the demo data.

export const BOOT_ID: string =
  process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || crypto.randomUUID();
