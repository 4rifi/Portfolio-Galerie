import { configuredDemoPortfolios } from "../demo-portfolios";
import { Gallery } from "../gallery";

export const metadata = { title: "Galerie | Portfolio-Galerie" };

export default function GalleryPage() {
  return <Gallery demoPortfolios={configuredDemoPortfolios()} />;
}
