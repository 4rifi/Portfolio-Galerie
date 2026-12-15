export interface SiteUpload {
  siteId: string;
  siteUrl: string;
  linked?: boolean;
}

export interface Portfolio extends SiteUpload {
  canManage?: boolean;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  socialLinks: string[];
  repositoryUrl: string;
  originalUrl: string;
  prompt: string;
  previewUrl?: string;
  publishedAt: string;
}

export interface PreviewInfo {
  title: string;
  embeddable: boolean;
}

export function previewImage(portfolio: Pick<Portfolio, "siteId" | "previewUrl">) {
  return portfolio.previewUrl ?? "/api/previews/" + portfolio.siteId + ".png";
}

export async function previewInfo(site: SiteUpload, signal?: AbortSignal): Promise<PreviewInfo> {
  const timeout = AbortSignal.timeout(22_000);
  const response = await fetch("/api/previews/" + site.siteId + ".json", {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new Error("Keine Vorschau verfügbar.");
  return response.json();
}

export function portfolioPath(slug: string) {
  return "/galerie/" + encodeURIComponent(slug);
}
