import { getLanguage } from "@/lib/i18n/server";
import { ResearchWorkspace } from "@/components/research/research-workspace";

export async function generateMetadata() {
  return { title: (await getLanguage()) === "en" ? "AI Research" : "Investigación IA" };
}

export default function ResearchPage() {
  return <ResearchWorkspace />;
}
