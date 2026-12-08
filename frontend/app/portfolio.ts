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
  publishedAt: string;
}

export interface SiteUpload {
  siteId: string;
  siteUrl: string;
}

export function previewImage(siteId: string) {
  return "/api/previews/" + siteId + ".png";
}
