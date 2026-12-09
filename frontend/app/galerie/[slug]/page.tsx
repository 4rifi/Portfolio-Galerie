import { configuredDemoPortfolios } from "../../demo-portfolios";
import { PortfolioDetail } from "../../portfolio-detail";

export function generateStaticParams() {
  return configuredDemoPortfolios()?.map(({ slug }) => ({ slug })) ?? [];
}

export default async function PortfolioPage({ params }: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const initialPortfolio = configuredDemoPortfolios()?.find((portfolio) => portfolio.slug === slug);
  return <PortfolioDetail key={slug} slug={slug} initialPortfolio={initialPortfolio} />;
}
