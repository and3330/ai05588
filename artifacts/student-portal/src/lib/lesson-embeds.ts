/** Addresses of the decks and pictures a lesson may carry. Used by both versions of the lesson page. */
export function googleSlidesEmbed(url: string): string {
  return url.includes("/embed") ? url : `${url.replace(/\/edit.*$|\/pub.*$|\/$/, "")}/embed?start=false&loop=false&delayms=3000`;
}

export function gammaEmbed(url: string): string {
  return url.includes("/embed/") ? url : url.replace("/docs/", "/embed/");
}

export function resolveImageUrl(imageUrl: string) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
  if (imageUrl.startsWith("http")) return imageUrl;
  if (imageUrl.startsWith("/objects/")) return `${baseUrl}/api/storage${imageUrl}`;
  return `${baseUrl}/api/storage/objects/${imageUrl}`;
}
