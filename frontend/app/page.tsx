import { configuredDemoPortfolios } from "./demo-portfolios";
import { Landing } from "./landing";

export default function Home() {
  return <Landing demoPortfolios={configuredDemoPortfolios()} />;
}
