-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PeriodType" AS ENUM ('ANNUAL', 'QUARTERLY');

-- CreateEnum
CREATE TYPE "DataSourceKind" AS ENUM ('MOCK', 'MANUAL', 'EXTERNAL', 'CALCULATED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "ticker" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "sector" TEXT,
    "industry" TEXT,
    "country" TEXT,
    "currency" TEXT NOT NULL,
    "reportingCurrency" TEXT NOT NULL,
    "fiscalYearEnd" TEXT,
    "description" TEXT,
    "website" TEXT,
    "logoUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketSnapshot" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "sharePrice" DECIMAL(24,6),
    "marketCap" DECIMAL(30,4),
    "enterpriseValue" DECIMAL(30,4),
    "sharesOutstanding" DECIMAL(30,6),
    "netDebt" DECIMAL(30,4),
    "currency" TEXT NOT NULL,

    CONSTRAINT "MarketSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialPeriod" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "periodType" "PeriodType" NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "fiscalQuarter" INTEGER,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "filingDate" TIMESTAMP(3),
    "isEstimate" BOOLEAN NOT NULL DEFAULT false,
    "dataSource" "DataSourceKind" NOT NULL,
    "currency" TEXT NOT NULL,

    CONSTRAINT "FinancialPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncomeStatement" (
    "id" TEXT NOT NULL,
    "financialPeriodId" TEXT NOT NULL,
    "revenue" DECIMAL(30,4),
    "costOfRevenue" DECIMAL(30,4),
    "grossProfit" DECIMAL(30,4),
    "researchAndDevelopment" DECIMAL(30,4),
    "salesAndMarketing" DECIMAL(30,4),
    "generalAndAdministrative" DECIMAL(30,4),
    "operatingExpenses" DECIMAL(30,4),
    "operatingIncome" DECIMAL(30,4),
    "interestExpense" DECIMAL(30,4),
    "otherIncomeExpense" DECIMAL(30,4),
    "pretaxIncome" DECIMAL(30,4),
    "incomeTaxExpense" DECIMAL(30,4),
    "netIncome" DECIMAL(30,4),
    "dilutedEPS" DECIMAL(20,8),
    "basicEPS" DECIMAL(20,8),
    "dilutedShares" DECIMAL(30,6),
    "basicShares" DECIMAL(30,6),
    "stockBasedCompensation" DECIMAL(30,4),

    CONSTRAINT "IncomeStatement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashFlowStatement" (
    "id" TEXT NOT NULL,
    "financialPeriodId" TEXT NOT NULL,
    "operatingCashFlow" DECIMAL(30,4),
    "capitalExpenditures" DECIMAL(30,4),
    "freeCashFlow" DECIMAL(30,4),
    "acquisitions" DECIMAL(30,4),
    "shareRepurchases" DECIMAL(30,4),
    "shareIssuance" DECIMAL(30,4),
    "dividendsPaid" DECIMAL(30,4),
    "debtIssued" DECIMAL(30,4),
    "debtRepaid" DECIMAL(30,4),
    "stockBasedCompensation" DECIMAL(30,4),

    CONSTRAINT "CashFlowStatement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BalanceSheet" (
    "id" TEXT NOT NULL,
    "financialPeriodId" TEXT NOT NULL,
    "cashAndEquivalents" DECIMAL(30,4),
    "shortTermInvestments" DECIMAL(30,4),
    "accountsReceivable" DECIMAL(30,4),
    "totalCurrentAssets" DECIMAL(30,4),
    "propertyPlantEquipment" DECIMAL(30,4),
    "goodwill" DECIMAL(30,4),
    "intangibleAssets" DECIMAL(30,4),
    "totalAssets" DECIMAL(30,4),
    "accountsPayable" DECIMAL(30,4),
    "totalCurrentLiabilities" DECIMAL(30,4),
    "shortTermDebt" DECIMAL(30,4),
    "longTermDebt" DECIMAL(30,4),
    "totalDebt" DECIMAL(30,4),
    "totalLiabilities" DECIMAL(30,4),
    "retainedEarnings" DECIMAL(30,4),
    "totalEquity" DECIMAL(30,4),

    CONSTRAINT "BalanceSheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalystEstimate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "metric" TEXT NOT NULL,
    "lowEstimate" DECIMAL(30,6),
    "meanEstimate" DECIMAL(30,6),
    "medianEstimate" DECIMAL(30,6),
    "highEstimate" DECIMAL(30,6),
    "numberOfAnalysts" INTEGER,
    "dataSource" "DataSourceKind" NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalystEstimate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserCompanyNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "reviewAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserCompanyNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Watchlist" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Watchlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchlistItem" (
    "watchlistId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "targetPrice" DECIMAL(24,6),
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "WatchlistItem_pkey" PRIMARY KEY ("watchlistId","companyId")
);

-- CreateTable
CREATE TABLE "ValuationScenario" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "modelType" TEXT NOT NULL,
    "assumptionsJson" JSONB NOT NULL,
    "resultsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ValuationScenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualDataOverride" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "fiscalPeriod" TEXT NOT NULL,
    "originalValue" DECIMAL(30,6),
    "overrideValue" DECIMAL(30,6) NOT NULL,
    "reason" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualDataOverride_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Company_ticker_key" ON "Company"("ticker");

-- CreateIndex
CREATE INDEX "MarketSnapshot_companyId_date_idx" ON "MarketSnapshot"("companyId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "MarketSnapshot_companyId_date_key" ON "MarketSnapshot"("companyId", "date");

-- CreateIndex
CREATE INDEX "FinancialPeriod_companyId_periodEnd_idx" ON "FinancialPeriod"("companyId", "periodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialPeriod_companyId_periodType_fiscalYear_fiscalQuart_key" ON "FinancialPeriod"("companyId", "periodType", "fiscalYear", "fiscalQuarter", "isEstimate");

-- CreateIndex
CREATE UNIQUE INDEX "IncomeStatement_financialPeriodId_key" ON "IncomeStatement"("financialPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "CashFlowStatement_financialPeriodId_key" ON "CashFlowStatement"("financialPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "BalanceSheet_financialPeriodId_key" ON "BalanceSheet"("financialPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalystEstimate_companyId_fiscalYear_metric_key" ON "AnalystEstimate"("companyId", "fiscalYear", "metric");

-- CreateIndex
CREATE INDEX "UserCompanyNote_userId_companyId_idx" ON "UserCompanyNote"("userId", "companyId");

-- CreateIndex
CREATE INDEX "ValuationScenario_userId_companyId_idx" ON "ValuationScenario"("userId", "companyId");

-- CreateIndex
CREATE INDEX "ManualDataOverride_companyId_fiscalPeriod_idx" ON "ManualDataOverride"("companyId", "fiscalPeriod");

-- AddForeignKey
ALTER TABLE "MarketSnapshot" ADD CONSTRAINT "MarketSnapshot_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialPeriod" ADD CONSTRAINT "FinancialPeriod_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomeStatement" ADD CONSTRAINT "IncomeStatement_financialPeriodId_fkey" FOREIGN KEY ("financialPeriodId") REFERENCES "FinancialPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashFlowStatement" ADD CONSTRAINT "CashFlowStatement_financialPeriodId_fkey" FOREIGN KEY ("financialPeriodId") REFERENCES "FinancialPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BalanceSheet" ADD CONSTRAINT "BalanceSheet_financialPeriodId_fkey" FOREIGN KEY ("financialPeriodId") REFERENCES "FinancialPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalystEstimate" ADD CONSTRAINT "AnalystEstimate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserCompanyNote" ADD CONSTRAINT "UserCompanyNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserCompanyNote" ADD CONSTRAINT "UserCompanyNote_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Watchlist" ADD CONSTRAINT "Watchlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchlistItem" ADD CONSTRAINT "WatchlistItem_watchlistId_fkey" FOREIGN KEY ("watchlistId") REFERENCES "Watchlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WatchlistItem" ADD CONSTRAINT "WatchlistItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationScenario" ADD CONSTRAINT "ValuationScenario_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationScenario" ADD CONSTRAINT "ValuationScenario_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualDataOverride" ADD CONSTRAINT "ManualDataOverride_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualDataOverride" ADD CONSTRAINT "ManualDataOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
