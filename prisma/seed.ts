import { PrismaClient } from "@prisma/client";
import { mockCompanies } from "../src/lib/providers/mock/data";

const prisma = new PrismaClient();

async function main() {
  for (const { profile } of mockCompanies) {
    await prisma.company.upsert({
      where: { ticker: profile.ticker },
      update: {
        name: profile.name,
        sector: profile.sector,
        industry: profile.industry,
        description: profile.description,
      },
      create: {
        ticker: profile.ticker,
        name: profile.name,
        exchange: profile.exchange,
        sector: profile.sector,
        industry: profile.industry,
        country: profile.country,
        currency: profile.currency,
        reportingCurrency: profile.currency,
        fiscalYearEnd: profile.fiscalYearEnd,
        description: profile.description,
        website: profile.website,
      },
    });
  }
}

main().finally(async () => prisma.$disconnect());
