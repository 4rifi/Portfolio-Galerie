import examples from "../../examples/catalog.json";
import type { Portfolio } from "./portfolio";

export function createDemoPortfolios(basePath: string): Portfolio[] {
  return examples.map(({ folder, ...metadata }) => ({
    ...metadata,
    slug: folder,
    siteId: folder,
    siteUrl: basePath + "/demo/sites/" + folder + "/",
    previewUrl: basePath + "/demo/previews/" + folder + ".png",
    socialLinks: [],
    repositoryUrl: "https://github.com/4rifi/Portfolio-Galerie/tree/main/examples/" + folder,
    originalUrl: "",
    publishedAt: "",
  }));
}
