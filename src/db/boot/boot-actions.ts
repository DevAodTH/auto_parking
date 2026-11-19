"use server";
// Every export here is a client-callable Server Action: async functions and types only.
import { BOOT_ID } from "@/db/boot/boot";

/** The id of the running server: random per process locally, the deployment id on Vercel. It changes when the server restarts or a new deployment goes live. */
export async function getBootId(): Promise<string> {
  return BOOT_ID;
}
