import Decimal from "decimal.js";

export type TerminalMethod = "perpetuity" | "multiple";

export type DcfInput = {
  baseFcf: number;
  annualGrowthRates: number[];
  wacc: number;
  terminalGrowth: number;
  terminalMethod?: TerminalMethod;
  exitMultiple?: number;
  debt: number;
  cash: number;
  dilutedShares: number;
  marginOfSafety: number;
  currentPrice?: number;
};

export type ReverseDcfInput = {
  currentPrice: number;
  baseFcf: number;
  years: number;
  wacc: number;
  terminalGrowth: number;
  terminalMethod?: TerminalMethod;
  exitMultiple?: number;
  debt: number;
  cash: number;
  dilutedShares: number;
};

export type ReverseDcfResult = {
  impliedFcfCagr: number | null;
  targetEquityValue: number;
  targetEnterpriseValue: number;
  reachable: boolean;
};

export function calculateDcf(input: DcfInput) {
  const method = input.terminalMethod ?? "perpetuity";
  if (method === "perpetuity" && input.wacc <= input.terminalGrowth) {
    throw new Error("WACC must be greater than terminal growth");
  }
  if (method === "multiple" && (!input.exitMultiple || input.exitMultiple <= 0)) {
    throw new Error("Exit multiple must be positive");
  }
  if (input.wacc <= 0 || input.dilutedShares <= 0 || input.annualGrowthRates.length === 0) {
    throw new Error("Invalid DCF assumptions");
  }

  let fcf = new Decimal(input.baseFcf);
  let presentValueFcf = new Decimal(0);
  const projectedFcfs: { year: number; fcf: number; pv: number }[] = [];

  input.annualGrowthRates.forEach((growthRate, index) => {
    fcf = fcf.times(new Decimal(1).plus(growthRate));
    const pv = fcf.div(new Decimal(1).plus(input.wacc).pow(index + 1));
    presentValueFcf = presentValueFcf.plus(pv);
    projectedFcfs.push({
      year: index + 1,
      fcf: fcf.toDecimalPlaces(4).toNumber(),
      pv: pv.toDecimalPlaces(4).toNumber(),
    });
  });

  const years = input.annualGrowthRates.length;
  const terminalValue = method === "multiple"
    ? fcf.times(input.exitMultiple ?? 15)
    : fcf
      .times(new Decimal(1).plus(input.terminalGrowth))
      .div(new Decimal(input.wacc).minus(input.terminalGrowth));

  const presentValueTerminal = terminalValue.div(new Decimal(1).plus(input.wacc).pow(years));
  const enterpriseValue = presentValueFcf.plus(presentValueTerminal);
  const equityValue = enterpriseValue.plus(input.cash).minus(input.debt);
  const fairValuePerShare = equityValue.div(input.dilutedShares);
  const buyPrice = fairValuePerShare.times(new Decimal(1).minus(input.marginOfSafety));
  const impliedUpside = input.currentPrice && input.currentPrice > 0
    ? fairValuePerShare.div(input.currentPrice).minus(1).toNumber()
    : null;

  return {
    projectedFcfs,
    presentValueFcf: presentValueFcf.toNumber(),
    terminalValue: terminalValue.toNumber(),
    presentValueTerminal: presentValueTerminal.toNumber(),
    enterpriseValue: enterpriseValue.toNumber(),
    equityValue: equityValue.toNumber(),
    fairValuePerShare: fairValuePerShare.toNumber(),
    buyPrice: buyPrice.toNumber(),
    impliedUpside,
  };
}

export function calculateReverseDcf(input: ReverseDcfInput): ReverseDcfResult {
  const targetEquityValue = input.currentPrice * input.dilutedShares;
  const targetEnterpriseValue = targetEquityValue + input.debt - input.cash;
  const method = input.terminalMethod ?? "perpetuity";

  if (
    input.currentPrice <= 0
    || input.baseFcf <= 0
    || input.dilutedShares <= 0
    || input.years < 1
    || input.wacc <= 0
    || (method === "perpetuity" && input.wacc <= input.terminalGrowth)
    || (method === "multiple" && (!input.exitMultiple || input.exitMultiple <= 0))
  ) {
    return {
      impliedFcfCagr: null,
      targetEquityValue,
      targetEnterpriseValue,
      reachable: false,
    };
  }

  const years = Math.max(1, Math.trunc(input.years));
  const evaluate = (g: number) =>
    calculateDcf({
      baseFcf: input.baseFcf,
      annualGrowthRates: Array.from({ length: years }, () => g),
      wacc: input.wacc,
      terminalGrowth: input.terminalGrowth,
      terminalMethod: method,
      exitMultiple: input.exitMultiple,
      debt: input.debt,
      cash: input.cash,
      dilutedShares: input.dilutedShares,
      marginOfSafety: 0,
    }).fairValuePerShare;

  let low = -0.4;
  let high = 1.5;
  const lowValue = evaluate(low);
  const highValue = evaluate(high);

  if (input.currentPrice < lowValue || input.currentPrice > highValue) {
    return {
      impliedFcfCagr: input.currentPrice < lowValue ? low : high,
      targetEquityValue,
      targetEnterpriseValue,
      reachable: false,
    };
  }

  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    if (evaluate(mid) < input.currentPrice) low = mid;
    else high = mid;
  }

  return {
    impliedFcfCagr: Number(((low + high) / 2).toFixed(6)),
    targetEquityValue,
    targetEnterpriseValue,
    reachable: true,
  };
}
