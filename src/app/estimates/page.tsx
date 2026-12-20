import { getLanguage } from "@/lib/i18n/server";
import { Sp500EstimatesExplorer } from "@/components/estimates/sp500-estimates-explorer";

export async function generateMetadata() {
  return { title: (await getLanguage()) === "en" ? "S&P 500 estimates" : "Estimaciones S&P 500" };
}

export default function EstimatesPage() {
  return <Sp500EstimatesExplorer />;
}
