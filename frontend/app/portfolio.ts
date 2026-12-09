export interface Portfolio {
  slug: string;
  siteId: string;
  title: string;
  description: string;
  tags: string[];
  socialLinks: string[];
  repositoryUrl: string;
  originalUrl: string;
  prompt: string;
  siteUrl: string;
  previewUrl?: string;
  publishedAt: string;
}

export interface SiteUpload {
  siteId: string;
  siteUrl: string;
}

export function previewImage(portfolio: Portfolio) {
  return portfolio.previewUrl ?? "/api/previews/" + portfolio.siteId + ".png";
}

export function portfolioPath(slug: string) {
  return "/galerie/" + encodeURIComponent(slug);
}
