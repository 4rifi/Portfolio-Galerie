import { Gallery } from "./gallery";
import { createDemoPortfolios } from "./demo-portfolios";

export default function Home() {
  const demoPortfolios = process.env.GALLERY_DEMO === "1"
    ? createDemoPortfolios(process.env.DEMO_BASE_PATH || "")
    : undefined;

  return <Gallery demoPortfolios={demoPortfolios} />;
}
