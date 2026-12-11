import type { BusinessCurrencyCode } from '../../types/faiza.ts';

export interface BusinessMetricsInput {
  unitCost?: number;
  sellingPrice?: number;
  unitsSold?: number;
  fixedCosts?: number;
  otherExpenses?: number;
  extraVariableCostPerUnit?: number;
  investmentCapital?: number;
  currency?: BusinessCurrencyCode | string;
  operatingExpenses?: number;
  depreciationAmortization?: number;
  taxRatePct?: number;
  marketingSpend?: number;
  newCustomersAcquired?: number;
  avgCustomerOrdersPerYear?: number;
  avgCustomerLifespanYears?: number;
  beginningInventoryValue?: number;
  endingInventoryValue?: number;
}

export interface BusinessMetricsResult {
  currency: BusinessCurrencyCode;
  currencySymbol: string;
  unitsSold: number;
  unitCost: number;
  sellingPrice: number;
  fixedCosts: number;
  otherExpenses: number;
  extraVariableCostPerUnit: number;
  revenue: number;
  costOfGoodsSold: number;
  totalExpenses: number;
  unitGrossProfit: number;
  grossProfit: number;
  grossMarginPct: number | null;
  ebitda: number;
  operatingMarginPct: number | null;
  estimatedTax: number;
  netProfit: number;
  netProfitAfterTax: number;
  netProfitMarginPct: number | null;
  markupPct: number | null;
  investmentUsed: number;
  roiPct: number | null;
  roas: number | null;
  cac: number | null;
  ltv: number | null;
  ltvToCacRatio: number | null;
  inventoryTurnover: number | null;
  contributionMarginPerUnit: number;
  breakEvenUnits: number | null;
  breakEvenRevenue: number | null;
  notes: string[];
  steps: string[];
}

export interface BusinessExpenseEntry {
  id: string;
  title: string;
  category: 'Inventory' | 'Marketing' | 'Delivery' | 'Operations' | 'Salary' | 'Other';
  amount: number;
  date: string;
}

const CURRENCY_SYMBOLS: Record<BusinessCurrencyCode, string> = {
  BDT: '৳',
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
};

export function normalizeBusinessCurrency(raw?: string): BusinessCurrencyCode {
  const upper = (raw || 'BDT').trim().toUpperCase();
  if (upper === 'USD' || upper === '$') return 'USD';
  if (upper === 'EUR' || upper === '€') return 'EUR';
  if (upper === 'GBP' || upper === '£') return 'GBP';
  if (upper === 'INR' || upper === '₹') return 'INR';
  return 'BDT';
}

export function getCurrencySymbol(code?: string): string {
  return CURRENCY_SYMBOLS[normalizeBusinessCurrency(code)];
}

export function formatMoney(amount: number, currency: BusinessCurrencyCode = 'BDT'): string {
  const symbol = getCurrencySymbol(currency);
  const safe = Number.isFinite(amount) ? amount : 0;
  const absFormatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: Math.abs(safe % 1) > 0.004 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${safe < 0 ? '-' : ''}${symbol}${absFormatted}`;
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, n);
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateBusinessMetrics(input: BusinessMetricsInput): BusinessMetricsResult {
  const currency = normalizeBusinessCurrency(input.currency);
  const currencySymbol = getCurrencySymbol(currency);

  const unitCost = cleanNum(input.unitCost, 0);
  const sellingPrice = cleanNum(input.sellingPrice, 0);
  const unitsSold = input.unitsSold !== undefined ? Math.max(0, cleanNum(input.unitsSold, 1)) : 1;
  const fixedCosts = cleanNum(input.fixedCosts, 0);
  const otherExpenses = cleanNum(input.otherExpenses, 0);
  const extraVariableCostPerUnit = cleanNum(input.extraVariableCostPerUnit, 0);
  const operatingExpenses = cleanNum(input.operatingExpenses, 0);
  const depreciationAmortization = cleanNum(input.depreciationAmortization, 0);
  const taxRatePct = Math.min(100, cleanNum(input.taxRatePct, 0));
  const marketingSpend = cleanNum(input.marketingSpend, 0);
  const newCustomersAcquired = cleanNum(input.newCustomersAcquired, 0);
  const avgCustomerOrdersPerYear = cleanNum(input.avgCustomerOrdersPerYear, 0);
  const avgCustomerLifespanYears = cleanNum(input.avgCustomerLifespanYears, 0);
  const beginningInventoryValue = cleanNum(input.beginningInventoryValue, 0);
  const endingInventoryValue = cleanNum(input.endingInventoryValue, 0);

  const revenue = round2(sellingPrice * unitsSold);
  const costOfGoodsSold = round2((unitCost + extraVariableCostPerUnit) * unitsSold);
  const totalExpenses = round2(
    costOfGoodsSold +
      fixedCosts +
      otherExpenses +
      operatingExpenses +
      marketingSpend +
      depreciationAmortization
  );

  const unitGrossProfit = round2(sellingPrice - unitCost);
  const grossProfit = round2(revenue - costOfGoodsSold);
  const grossMarginPct = revenue > 0 ? round2((grossProfit / revenue) * 100) : null;

  const netProfit = round2(revenue - totalExpenses);
  const ebitda = round2(netProfit + depreciationAmortization);
  const operatingMarginPct = revenue > 0 ? round2((netProfit / revenue) * 100) : null;
  const estimatedTax = netProfit > 0 && taxRatePct > 0 ? round2(netProfit * (taxRatePct / 100)) : 0;
  const netProfitAfterTax = round2(netProfit - estimatedTax);
  const netProfitMarginPct = revenue > 0 ? round2((netProfitAfterTax / revenue) * 100) : null;
  const markupPct = unitCost > 0 ? round2(((sellingPrice - unitCost) / unitCost) * 100) : null;

  const investmentUsed = round2(
    input.investmentCapital !== undefined && cleanNum(input.investmentCapital, 0) > 0
      ? cleanNum(input.investmentCapital, 0)
      : totalExpenses
  );
  const roiPct = investmentUsed > 0 ? round2((netProfitAfterTax / investmentUsed) * 100) : null;

  const contributionMarginPerUnit = round2(sellingPrice - unitCost - extraVariableCostPerUnit);
  const breakEvenUnits =
    fixedCosts > 0 && contributionMarginPerUnit > 0
      ? Math.ceil(fixedCosts / contributionMarginPerUnit)
      : contributionMarginPerUnit > 0 && fixedCosts === 0
        ? 0
        : null;
  const breakEvenRevenue =
    breakEvenUnits !== null && sellingPrice > 0 ? round2(breakEvenUnits * sellingPrice) : null;

  const roas = marketingSpend > 0 ? round2(revenue / marketingSpend) : null;
  const cac =
    marketingSpend > 0 && newCustomersAcquired > 0
      ? round2(marketingSpend / newCustomersAcquired)
      : null;
  const ltv =
    avgCustomerOrdersPerYear > 0 && avgCustomerLifespanYears > 0
      ? round2(contributionMarginPerUnit * avgCustomerOrdersPerYear * avgCustomerLifespanYears)
      : null;
  const ltvToCacRatio = ltv !== null && cac !== null && cac > 0 ? round2(ltv / cac) : null;

  const averageInventory =
    beginningInventoryValue > 0 && endingInventoryValue > 0
      ? (beginningInventoryValue + endingInventoryValue) / 2
      : beginningInventoryValue > 0
        ? beginningInventoryValue
        : endingInventoryValue > 0
          ? endingInventoryValue
          : 0;
  const inventoryTurnover =
    averageInventory > 0 && costOfGoodsSold > 0
      ? round2(costOfGoodsSold / averageInventory)
      : null;

  const notes: string[] = [];
  if (sellingPrice > 0 && unitCost >= sellingPrice) {
    notes.push('Selling price is at or below unit cost — each sale loses money or breaks even on COGS alone.');
  }
  if (
    fixedCosts === 0 &&
    otherExpenses === 0 &&
    operatingExpenses === 0 &&
    marketingSpend === 0 &&
    extraVariableCostPerUnit === 0 &&
    sellingPrice > 0
  ) {
    notes.push(
      'Only product unit cost is included so far. Delivery, packaging, marketing/ads, platform fees, and fixed rent will reduce Net Profit.'
    );
  }
  if (fixedCosts > 0 && contributionMarginPerUnit <= 0) {
    notes.push(
      'Contribution margin per unit is not positive, so Fixed Costs cannot be recovered until price increases or variable unit cost decreases.'
    );
  }
  if (ltvToCacRatio !== null && ltvToCacRatio < 3) {
    notes.push(
      `LTV:CAC ratio is ${ltvToCacRatio}x (below healthy 3.0x benchmark) — optimize retention, AOV, or ad targeting before scaling spend.`
    );
  }
  if (roas !== null && roas < 2) {
    notes.push(
      `ROAS is ${roas}x — confirm your gross margin is high enough to cover COGS, delivery, returns, and fixed overhead.`
    );
  }

  const steps: string[] = [
    `Revenue = ${formatMoney(sellingPrice, currency)} × ${unitsSold} unit(s) = ${formatMoney(revenue, currency)}`,
    `COGS = ${formatMoney(unitCost + extraVariableCostPerUnit, currency)} × ${unitsSold} unit(s) = ${formatMoney(costOfGoodsSold, currency)}`,
    `Gross Profit = ${formatMoney(revenue, currency)} − ${formatMoney(costOfGoodsSold, currency)} = ${formatMoney(grossProfit, currency)}`,
  ];

  if (grossMarginPct !== null) {
    steps.push(
      `Gross Margin = (${formatMoney(grossProfit, currency)} ÷ ${formatMoney(revenue, currency)}) × 100 = ${grossMarginPct.toFixed(2)}%`
    );
  }
  if (
    fixedCosts > 0 ||
    otherExpenses > 0 ||
    operatingExpenses > 0 ||
    marketingSpend > 0 ||
    depreciationAmortization > 0
  ) {
    const overhead = round2(
      fixedCosts + otherExpenses + operatingExpenses + marketingSpend + depreciationAmortization
    );
    steps.push(
      `Total Expenses = ${formatMoney(costOfGoodsSold, currency)} + ${formatMoney(overhead, currency)} = ${formatMoney(totalExpenses, currency)}`
    );
    steps.push(
      `Operating Profit (EBIT) = ${formatMoney(netProfit, currency)} | EBITDA = ${formatMoney(ebitda, currency)}`
    );
    if (estimatedTax > 0) {
      steps.push(
        `Estimated Tax (${taxRatePct}%) = ${formatMoney(estimatedTax, currency)} -> Net Profit After Tax = ${formatMoney(netProfitAfterTax, currency)}`
      );
    } else {
      steps.push(
        `Net Profit = ${formatMoney(revenue, currency)} − ${formatMoney(totalExpenses, currency)} = ${formatMoney(netProfit, currency)}${
          netProfitMarginPct !== null ? ` (${netProfitMarginPct.toFixed(2)}% Net Margin)` : ''
        }`
      );
    }
  }
  if (roiPct !== null && investmentUsed > 0) {
    steps.push(
      `ROI = (${formatMoney(netProfitAfterTax, currency)} ÷ ${formatMoney(investmentUsed, currency)}) × 100 = ${roiPct.toFixed(2)}%`
    );
  }
  if (roas !== null) {
    steps.push(`ROAS = ${formatMoney(revenue, currency)} ÷ ${formatMoney(marketingSpend, currency)} = ${roas}x`);
  }
  if (cac !== null) {
    steps.push(`CAC = ${formatMoney(marketingSpend, currency)} ÷ ${newCustomersAcquired} customer(s) = ${formatMoney(cac, currency)}`);
  }
  if (ltv !== null) {
    steps.push(
      `LTV (Gross Contribution) = ${formatMoney(contributionMarginPerUnit, currency)} × ${avgCustomerOrdersPerYear}/yr × ${avgCustomerLifespanYears} yr(s) = ${formatMoney(ltv, currency)}`
    );
  }
  if (breakEvenUnits !== null && fixedCosts > 0) {
    steps.push(
      `Break-even Units = ${formatMoney(fixedCosts, currency)} ÷ ${formatMoney(contributionMarginPerUnit, currency)} = ${breakEvenUnits} unit(s)`
    );
  }
  if (inventoryTurnover !== null) {
    steps.push(
      `Inventory Turnover = ${formatMoney(costOfGoodsSold, currency)} ÷ ${formatMoney(averageInventory, currency)} = ${inventoryTurnover}x`
    );
  }

  return {
    currency,
    currencySymbol,
    unitsSold,
    unitCost,
    sellingPrice,
    fixedCosts,
    otherExpenses,
    extraVariableCostPerUnit,
    revenue,
    costOfGoodsSold,
    totalExpenses,
    unitGrossProfit,
    grossProfit,
    grossMarginPct,
    ebitda,
    operatingMarginPct,
    estimatedTax,
    netProfit,
    netProfitAfterTax,
    netProfitMarginPct,
    markupPct,
    investmentUsed,
    roiPct,
    roas,
    cac,
    ltv,
    ltvToCacRatio,
    inventoryTurnover,
    contributionMarginPerUnit,
    breakEvenUnits,
    breakEvenRevenue,
    notes,
    steps,
  };
}

export type BusinessVoiceCommandIntent = 'activate' | 'deactivate' | null;

export function detectBusinessVoiceCommand(rawText: string): BusinessVoiceCommandIntent {
  const text = rawText.trim().toLowerCase();
  if (!text) return null;

  // Check deactivation commands first so phrases like "business mood off koro" don't false-match
  if (
    /(?:deactivate|disable|exit|close|stop|leave|turn\s*off|switch\s*off|quit|end)\s+(?:the\s+)?business\s*(?:mood|mode|brain)?/i.test(
      text
    ) ||
    /business\s*(?:mood|mode|brain)\s*(?:off|stop|close|exit|bondho|bondu|shesh|khatam)\b/i.test(
      text
    ) ||
    /(?:বিজনেস|ব্যবসা|ব্যবসায়িক)\s*(?:মুড|মোড|ব্রেইন)\s*(?:বন্ধ|অফ|শেষ)/i.test(rawText)
  ) {
    return 'deactivate';
  }

  // Check activation commands in English, Banglish, and Bangla
  if (
    /(?:activate|enable|start|open|enter|switch\s*to|turn\s*on|on)\s+(?:the\s+)?business\s*(?:mood|mode|brain)\b/i.test(
      text
    ) ||
    /business\s*(?:mood|mode|brain)\s*(?:activate|enable|on|start|chalu|shuru|koro|kor|dao)\b/i.test(
      text
    ) ||
    /(?:faiza\s*,?\s*)?business\s*(?:mood|mode)\s*(?:activate|on)\s*(?:koro|kor|plz|please)?$/i.test(
      text
    ) ||
    /(?:বিজনেস|ব্যবসা|ব্যবসায়িক)\s*(?:মুড|মোড|ব্রেইন)\s*(?:অ্যাক্টিভেট|অন|চালু|শুরু|করো|করুন|দাও)/i.test(
      rawText
    )
  ) {
    return 'activate';
  }

  return null;
}
