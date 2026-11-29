import type { CloudinarySignature } from "@/lib/types";

/**
 * Client-side helper: fetch a signed-upload signature from this app's own
 * route handler (`/api/media/sign`), which proxies to the API with the
 * admin's session token. The Cloudinary secret never reaches the browser.
 */
export async function fetchUploadSignature(folder: string): Promise<CloudinarySignature> {
  const response = await fetch(`/api/media/sign?folder=${encodeURIComponent(folder)}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) {
    throw new Error("Could not get an upload signature. Try again.");
  }
  return (await response.json()) as CloudinarySignature;
}
