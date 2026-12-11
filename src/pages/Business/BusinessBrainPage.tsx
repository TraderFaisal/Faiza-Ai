import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  Calculator,
  Compass,
  FileText,
  Layers,
  Lightbulb,
  Megaphone,
  MessageCircle,
  MessageSquarePlus,
  PhoneCall,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { HologramStage } from '../../components/Avatar/HologramStage.tsx';
import { ChatComposer } from '../../components/Chat/ChatComposer.tsx';
import { ChatStream } from '../../components/Chat/ChatStream.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import {
  calculateBusinessMetrics,
  formatMoney,
  getCurrencySymbol,
  type BusinessExpenseEntry,
} from '../../services/business/businessCalculator.ts';
import type {
  BusinessCurrencyCode,
  BusinessIndustryCategory,
  BusinessRevenueModel,
  ChatMessage,
} from '../../types/faiza.ts';

type FinanceTab = 'profit' | 'breakeven' | 'unit_econ' | 'expenses';

const EXPENSES_STORAGE_KEY = 'faiza_business_expenses_v1';

const CURRENCIES: Array<{ code: BusinessCurrencyCode; label: string }> = [
  { code: 'BDT', label: 'BDT (৳)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'INR', label: 'INR (₹)' },
];

const INDUSTRY_CATEGORIES: Array<{ code: BusinessIndustryCategory; label: string }> = [
  { code: 'retail_traditional', label: 'Retail, Food & Traditional Shops' },
  { code: 'digital_online', label: 'E-Commerce, SaaS & Digital Online' },
  { code: 'manufacturing', label: 'Manufacturing & Production' },
  { code: 'services', label: 'Consulting, Agency & Services' },
  { code: 'agriculture', label: 'Agriculture, Dairy, Poultry & Fisheries' },
  { code: 'b2b_industrial', label: 'B2B, Import/Export & Logistics' },
  { code: 'real_estate', label: 'Real Estate & Construction' },
  { code: 'media_creative', label: 'Media, Creator & Events' },
  { code: 'finance_investment', label: 'Finance, Fintech & Investment' },
  { code: 'emerging_tech', label: 'AI, Clean Tech & Emerging Tech' },
  { code: 'other', label: 'Other / Custom Industry' },
];

const REVENUE_MODELS: Array<{ code: BusinessRevenueModel; label: string }> = [
  { code: 'one_time', label: 'One-Time Product / Service Sales' },
  { code: 'subscription', label: 'Subscription / Recurring Membership' },
  { code: 'commission', label: 'Commission / Brokerage' },
  { code: 'marketplace', label: 'Two-Sided Marketplace' },
  { code: 'retainer', label: 'Monthly Retainer / Agency' },
  { code: 'wholesale', label: 'Wholesale & Distribution' },
  { code: 'freemium', label: 'Freemium -> Paid Upgrade' },
  { code: 'usage_based', label: 'Usage-Based / Pay-Per-Use' },
  { code: 'rental', label: 'Rental / Leasing' },
  { code: 'licensing', label: 'Licensing / IP Royalty' },
  { code: 'advertising', label: 'Advertising / Sponsorship' },
  { code: 'transaction_fee', label: 'Transaction Fee' },
  { code: 'franchise', label: 'Franchise Model' },
  { code: 'recurring_service', label: 'Recurring Maintenance / Service' },
];

const REPORT_TYPES = [
  'Business Plan',
  'SWOT Analysis',
  'Financial Report',
  'Market & Competitor Report',
  'Marketing & Growth Plan',
  'Sales Conversion Report',
  'Operations & SOP Manual',
  'Investment Proposal',
  'Executive Summary',
] as const;

const STRATEGY_MODULES: Array<{
  id: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  buildPrompt: (businessSummary: string) => string;
}> = [
  {
    id: 'Universal Idea & Model Analyzer',
    label: 'Universal Idea & Model Analyzer',
    subtitle: '12 business levers, 6 analysis pillars & risk check',
    icon: Lightbulb,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (Universal Business Intelligence Brain X). Evaluate this business idea/model${ctx ? ` (${ctx})` : ''}: analyze all 6 pillars (Market Opportunity, Business Economics, Operational Feasibility, Competitive Advantage, Risks, Growth Potential), check the 12 core business model levers, ask for any missing numbers, and deliver an honest 8-section executive evaluation.`,
  },
  {
    id: 'Startup Builder (0 → Launch)',
    label: 'Startup Builder (0 → Launch)',
    subtitle: '15-step capital-realistic roadmap from zero to first sales',
    icon: Rocket,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (Startup Founder & Architect). Build a realistic 15-step 0-to-Launch startup roadmap${ctx ? ` for ${ctx}` : ''} matched strictly to available capital: validation, customer discovery, niche positioning, sourcing/MVP, pricing, pilot sales funnel, SOPs, and Day-1 to Day-30 execution milestones.`,
  },
  {
    id: 'Growth Bottleneck Diagnostic',
    label: 'Growth Bottleneck Diagnostic',
    subtitle: 'Find exact root causes of slow sales, low profit, or burn',
    icon: Activity,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (CEO Turnaround & Diagnostic Specialist). Run a root-cause diagnostic${ctx ? ` for ${ctx}` : ''} across Demand, Traffic, Conversion, Pricing/Margins, Product/Return Rate, Trust, Cash Flow/Inventory, Operations, Competition, and Execution. Ask sharp diagnostic questions if metrics are missing and rank the top 3 fixes by ROI.`,
  },
  {
    id: 'Market & Competitor Research',
    label: 'Market & Competitor Research',
    subtitle: 'Live web-backed market benchmarks & differentiation gaps',
    icon: Compass,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (Market Research Analyst). Research and structure competitive intelligence${ctx ? ` for ${ctx}` : ''}: identify verified market demand drivers, real competitor positioning gaps, pricing benchmarks, and customer willingness-to-pay tests using web search where needed—never fabricating unverified statistics.`,
  },
  {
    id: 'Marketing & Customer Psychology',
    label: 'Marketing & Customer Psychology',
    subtitle: 'Funnel, offer hooks, CAC vs LTV & retention triggers',
    icon: Megaphone,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (Marketing & Sales Director). Design a high-converting marketing & customer psychology strategy${ctx ? ` for ${ctx}` : ''}: core customer desires/objections, trust triggers, irresistible offer structure, organic + paid channel plan, CAC control, LTV expansion, and weekly KPIs.`,
  },
  {
    id: 'Operations, Supply Chain & SOPs',
    label: 'Operations, Supply Chain & SOPs',
    subtitle: 'Daily workflow SOPs, QC, vendor control & automation',
    icon: Layers,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (Operations Manager & Automation Architect). Build practical SOPs and operational controls${ctx ? ` for ${ctx}` : ''}: order/delivery workflow, inventory & supplier backup rules, quality control checkpoints, bottleneck elimination, and low-cost automation steps.`,
  },
  {
    id: 'CEO 90-Day Strategy & Scenarios',
    label: 'CEO 90-Day Strategy & Scenarios',
    subtitle: 'Best / Realistic / Worst cases, cashflow & 90-day plan',
    icon: TrendingUp,
    buildPrompt: (ctx) =>
      `Act as FAIZA Business Brain (CEO Advisor). Build an executive 90-day operating strategy${ctx ? ` for ${ctx}` : ''}: compare Best-case, Realistic, and Worst-case scenarios, separate cash flow from paper profit, warn of critical failure risks, and set clear 7-day, 30-day, and 90-day success metrics.`,
  },
];

const QUICK_BUSINESS_PROMPTS = [
  '১০০ টাকায় কিনে ১৫০ টাকায় বিক্রি করলে লাভ কত শতাংশ?',
  'আমার ৫০,০০০ টাকা পুঁজিতে ই-কমার্স আইডিয়া যাচাই করো',
  'আমার ব্যবসা গ্রো করছে না — আসল সমস্যা কোথায় বের করো',
  'Calculate ROAS, CAC, LTV & break-even for my business',
  'Give me a step-by-step 0-to-Launch startup roadmap',
];

function loadExpenses(): BusinessExpenseEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXPENSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BusinessExpenseEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.category === 'string' &&
        typeof item.date === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount)
    );
  } catch {
    return [];
  }
}

export const BusinessBrainPage: React.FC = () => {
  const {
    businessModeGlobal,
    businessTopic,
    setBusinessTopic,
    businessProfile,
    updateBusinessProfile,
    activateBusinessMode,
    deactivateBusinessMode,
    setCallModeOpen,
    toggleContinuousVoice,
    continuousVoiceActive,
    sendMessage,
    isStreaming,
    createNewConversation,
    setSessionDrawerOpen,
    setActivePage,
    jarvisState,
    currentEmotion,
    audioLevel,
    avatarGesture,
    restorePreviousAvatarMode,
    preferences,
  } = useFaiza();

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');
  const [controlsFocused, setControlsFocused] = useState(false);
  const [selectedReportType, setSelectedReportType] = useState<(typeof REPORT_TYPES)[number]>(
    'Business Plan'
  );

  // Calculator state (pre-populated with profile values or clear base values — user edits directly)
  const [financeTab, setFinanceTab] = useState<FinanceTab>('profit');
  const [unitCostInput, setUnitCostInput] = useState<string>(() =>
    businessProfile.unitCost !== undefined ? String(businessProfile.unitCost) : '100'
  );
  const [sellingPriceInput, setSellingPriceInput] = useState<string>(() =>
    businessProfile.sellingPrice !== undefined ? String(businessProfile.sellingPrice) : '150'
  );
  const [unitsSoldInput, setUnitsSoldInput] = useState<string>('1');
  const [extraCostPerUnitInput, setExtraCostPerUnitInput] = useState<string>('0');
  const [adSpendInput, setAdSpendInput] = useState<string>('0');
  const [fixedCostsInput, setFixedCostsInput] = useState<string>(() =>
    businessProfile.monthlyFixedCosts !== undefined
      ? String(businessProfile.monthlyFixedCosts)
      : '0'
  );

  // Advanced Unit Economics & Financial Intelligence inputs
  const [operatingExpensesInput, setOperatingExpensesInput] = useState<string>('0');
  const [depreciationInput, setDepreciationInput] = useState<string>('0');
  const [taxRatePctInput, setTaxRatePctInput] = useState<string>('0');
  const [newCustomersInput, setNewCustomersInput] = useState<string>('0');
  const [ordersPerYearInput, setOrdersPerYearInput] = useState<string>('2');
  const [lifespanYearsInput, setLifespanYearsInput] = useState<string>('1');
  const [avgInventoryInput, setAvgInventoryInput] = useState<string>('0');

  // Local Expense Tracker state (starts cleanly empty — no fabricated expenses)
  const [expenses, setExpenses] = useState<BusinessExpenseEntry[]>(loadExpenses);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseCategory, setExpenseCategory] =
    useState<BusinessExpenseEntry['category']>('Operations');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [savingMemory, setSavingMemory] = useState(false);
  const [memorySavedNotice, setMemorySavedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
    } catch {
      // ignore quota errors
    }
  }, [expenses]);

  const currency: BusinessCurrencyCode = businessProfile.currency || 'BDT';
  const currencySymbol = getCurrencySymbol(currency);

  const calcResult = useMemo(() => {
    const num = (val: string) => {
      const parsed = Number(val);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    };
    const invVal = num(avgInventoryInput);
    return calculateBusinessMetrics({
      currency,
      unitCost: num(unitCostInput),
      sellingPrice: num(sellingPriceInput),
      unitsSold: Math.max(0, num(unitsSoldInput) || 0),
      extraVariableCostPerUnit: num(extraCostPerUnitInput),
      marketingSpend: num(adSpendInput),
      fixedCosts: num(fixedCostsInput),
      operatingExpenses: num(operatingExpensesInput),
      depreciationAmortization: num(depreciationInput),
      taxRatePct: num(taxRatePctInput),
      newCustomersAcquired: num(newCustomersInput),
      avgCustomerOrdersPerYear: num(ordersPerYearInput),
      avgCustomerLifespanYears: num(lifespanYearsInput),
      beginningInventoryValue: invVal,
      endingInventoryValue: invVal,
      investmentCapital:
        businessProfile.startupCapital && businessProfile.startupCapital > 0
          ? businessProfile.startupCapital
          : undefined,
    });
  }, [
    adSpendInput,
    avgInventoryInput,
    businessProfile.startupCapital,
    currency,
    depreciationInput,
    extraCostPerUnitInput,
    fixedCostsInput,
    lifespanYearsInput,
    newCustomersInput,
    operatingExpensesInput,
    ordersPerYearInput,
    sellingPriceInput,
    taxRatePctInput,
    unitCostInput,
    unitsSoldInput,
  ]);

  const totalLoggedExpenses = useMemo(
    () => expenses.reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0),
    [expenses]
  );

  const businessProfileSummary = useMemo(() => {
    const parts = [
      businessProfile.businessName,
      businessProfile.industrySubType || businessProfile.productName,
      businessProfile.revenueModel ? `Model: ${businessProfile.revenueModel}` : '',
      businessProfile.countryOrMarket ? `Market: ${businessProfile.countryOrMarket}` : '',
      businessProfile.targetCustomer ? `Target: ${businessProfile.targetCustomer}` : '',
      businessProfile.startupCapital
        ? `Capital: ${formatMoney(businessProfile.startupCapital, currency)}`
        : '',
      businessProfile.currentChallenge ? `Challenge: ${businessProfile.currentChallenge}` : '',
    ].filter(Boolean);
    return parts.join(' | ');
  }, [
    businessProfile.businessName,
    businessProfile.countryOrMarket,
    businessProfile.currentChallenge,
    businessProfile.industrySubType,
    businessProfile.productName,
    businessProfile.revenueModel,
    businessProfile.startupCapital,
    businessProfile.targetCustomer,
    currency,
  ]);

  const askWithBusinessContext = async (prompt: string, topicOverride?: string) => {
    if (isStreaming) return;
    await sendMessage({
      text: prompt,
      companionContext: {
        mode: 'business',
        mood: 'business',
        businessTopic: topicOverride ?? businessTopic ?? undefined,
        businessProfile,
      },
    });
  };

  const handleAnalyzeCalculatedNumbers = () => {
    const unitCost = Number(unitCostInput) || 0;
    const sellingPrice = Number(sellingPriceInput) || 0;
    const units = Number(unitsSoldInput) || 1;
    const summaryPrompt =
      `Review these exact business financial & unit economics numbers (${currency}): ` +
      `Unit Cost=${formatMoney(unitCost, currency)}, Selling Price=${formatMoney(sellingPrice, currency)}, ` +
      `Units=${units}, Delivery/Extra per unit=${formatMoney(Number(extraCostPerUnitInput) || 0, currency)}, ` +
      `Marketing Spend=${formatMoney(Number(adSpendInput) || 0, currency)}, Fixed Costs=${formatMoney(Number(fixedCostsInput) || 0, currency)}, ` +
      `OPEX=${formatMoney(Number(operatingExpensesInput) || 0, currency)}. ` +
      `Computed Gross Profit=${formatMoney(calcResult.grossProfit, currency)} (${calcResult.grossMarginPct ?? 0}% margin, ${calcResult.markupPct ?? 0}% markup), ` +
      `EBITDA=${formatMoney(calcResult.ebitda, currency)}, Net Profit After Tax=${formatMoney(calcResult.netProfitAfterTax, currency)}, ` +
      `ROI=${calcResult.roiPct !== null ? `${calcResult.roiPct}%` : 'N/A'}, ` +
      `ROAS=${calcResult.roas !== null ? `${calcResult.roas}x` : 'N/A'}, ` +
      `CAC=${calcResult.cac !== null ? formatMoney(calcResult.cac, currency) : 'N/A'}, ` +
      `LTV=${calcResult.ltv !== null ? formatMoney(calcResult.ltv, currency) : 'N/A'}, ` +
      `LTV:CAC=${calcResult.ltvToCacRatio !== null ? `${calcResult.ltvToCacRatio}x` : 'N/A'}, ` +
      `Inventory Turnover=${calcResult.inventoryTurnover !== null ? `${calcResult.inventoryTurnover}x` : 'N/A'}, ` +
      `Break-even=${calcResult.breakEvenUnits !== null ? `${calcResult.breakEvenUnits} units (${formatMoney(calcResult.breakEvenRevenue ?? 0, currency)})` : 'N/A'}. ` +
      `Give a CEO-level diagnosis on margin health, cash flow vs paper profit risks, CAC/LTV sustainability, and concrete pricing or cost moves.`;
    setBusinessTopic('Financial & Unit Economics Review');
    void askWithBusinessContext(summaryPrompt, 'Financial & Unit Economics Review');
  };

  const handleGenerateReport = () => {
    const prompt =
      `Generate an executive-ready "${selectedReportType}"${
        businessProfileSummary ? ` for: ${businessProfileSummary}` : ''
      }. Include verified figures provided (${currency}: Unit Cost=${formatMoney(
        calcResult.unitCost,
        currency
      )}, Selling Price=${formatMoney(calcResult.sellingPrice, currency)}, Gross Margin=${
        calcResult.grossMarginPct ?? 0
      }%, Net Profit After Tax=${formatMoney(calcResult.netProfitAfterTax, currency)}), ` +
      `explicitly separate Verified Facts vs Assumptions vs Estimates, flag any missing inputs clearly, and organize using the 8-section executive structure.`;
    setBusinessTopic(selectedReportType);
    void askWithBusinessContext(prompt, selectedReportType);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const title = expenseTitle.trim();
    const amt = Number(expenseAmount);
    if (!title || !Number.isFinite(amt) || amt <= 0) return;
    setExpenses((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        category: expenseCategory,
        amount: Math.round(amt * 100) / 100,
        date: new Date().toISOString(),
      },
      ...prev,
    ]);
    setExpenseTitle('');
    setExpenseAmount('');
  };

  const handleSaveProfileMemory = async () => {
    setSavingMemory(true);
    setMemorySavedNotice(null);
    try {
      const content = [
        businessProfile.businessName && `Business: ${businessProfile.businessName}`,
        businessProfile.industryCategory && `Industry Cluster: ${businessProfile.industryCategory}`,
        businessProfile.industrySubType && `Niche: ${businessProfile.industrySubType}`,
        businessProfile.revenueModel && `Revenue Model: ${businessProfile.revenueModel}`,
        businessProfile.countryOrMarket && `Market: ${businessProfile.countryOrMarket}`,
        businessProfile.productName && `Offering: ${businessProfile.productName}`,
        businessProfile.targetCustomer && `Target Customer: ${businessProfile.targetCustomer}`,
        `Currency: ${currency}`,
        businessProfile.startupCapital &&
          `Capital: ${currencySymbol}${businessProfile.startupCapital}`,
        unitCostInput && `Unit Cost: ${currencySymbol}${unitCostInput}`,
        sellingPriceInput && `Selling Price: ${currencySymbol}${sellingPriceInput}`,
        fixedCostsInput && `Monthly Fixed Costs: ${currencySymbol}${fixedCostsInput}`,
        businessProfile.marketingBudget &&
          `Marketing Budget: ${currencySymbol}${businessProfile.marketingBudget}`,
        businessProfile.competitors && `Competitors: ${businessProfile.competitors}`,
        businessProfile.currentChallenge && `Challenge: ${businessProfile.currentChallenge}`,
        businessProfile.businessGoal && `Goal: ${businessProfile.businessGoal}`,
      ]
        .filter(Boolean)
        .join(' | ');

      await apiClient.createMemory({
        title: businessProfile.businessName
          ? `Business Context: ${businessProfile.businessName}`
          : 'FAIZA Business Profile',
        memoryType: 'PROJECTS',
        memoryContent: content || 'Active Business Brain workspace profile.',
        importance: 4,
        isPinned: true,
      });
      setMemorySavedNotice('Saved to FAIZA Memory');
      setTimeout(() => setMemorySavedNotice(null), 2600);
    } catch {
      setMemorySavedNotice('Could not save right now');
    } finally {
      setSavingMemory(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#06070A] text-[#F4F6FF]">
      {/* Left / Top Executive Controls & Calculators Rail */}
      <div
        onFocusCapture={() => setControlsFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setControlsFocused(false);
          }
        }}
        className={`w-full lg:w-[420px] xl:w-[450px] shrink-0 overflow-y-auto overscroll-contain border-b lg:border-b-0 lg:border-r border-amber-400/15 bg-[#090D16]/95 p-4 sm:p-5 space-y-5 max-h-[45dvh] lg:max-h-none ${
          controlsFocused ? '' : "max-lg:[[data-keyboard-open='true']_&]:hidden"
        }`}
      >
        {/* Businessman Hologram & Business Mood Switch */}
        <section className="rounded-xl border border-amber-400/25 bg-gradient-to-b from-[#0C1324] to-[#070910] p-4 space-y-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Briefcase className="w-4 h-4 text-amber-400 shrink-0" />
                <h1 className="font-display text-base font-semibold text-[#F8FAFC] truncate">
                  FAIZA Business Brain X
                </h1>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (businessModeGlobal) {
                    deactivateBusinessMode();
                  } else {
                    activateBusinessMode({ switchAvatar: true });
                  }
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  businessModeGlobal
                    ? 'border-amber-400/70 bg-amber-400/15 text-amber-200'
                    : 'border-white/15 bg-[#06070A] text-[#A2A8BC] hover:text-[#F8FAFC]'
                }`}
              >
                {businessModeGlobal ? 'Business Mood ON' : 'Activate Mood'}
              </button>
            </div>
            <p className="text-xs text-[#9AA5BD]">
              Universal Business Intelligence · Finance · Strategy · Diagnostics
            </p>
          </div>

          <HologramStage
            mode="businessman"
            state={jarvisState}
            emotion={currentEmotion}
            audioLevel={audioLevel}
            gesture={avatarGesture}
            accentColor={preferences.accentColor}
            animationIntensity={preferences.animationIntensity}
            sizePx={172}
            heightCss="clamp(180px, 26dvh, 240px)"
            showStateBadge
            onReturnPreviousMode={() => {
              restorePreviousAvatarMode();
              setActivePage('hud');
            }}
            onClick={() => setCallModeOpen(true)}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCallModeOpen(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-[#06070A] text-xs font-semibold hover:brightness-105 transition-all whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>Voice Briefing</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleContinuousVoice()}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                continuousVoiceActive
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-[#06070A] text-[#F4F6FF] hover:border-amber-400/50'
              }`}
            >
              <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{continuousVoiceActive ? 'Stop Mic' : 'Hands-Free Mic'}</span>
            </button>
          </div>
        </section>

        {/* Financial Calculators & Unit Economics */}
        <section className="rounded-xl border border-white/10 bg-[#070B14] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="text-xs font-semibold tracking-wide text-[#F4F6FF]">
                Universal Financial Engine
              </h2>
            </div>
            <select
              aria-label="Business currency"
              value={currency}
              onChange={(e) =>
                updateBusinessProfile({ currency: e.target.value as BusinessCurrencyCode })
              }
              className="px-2 py-1 rounded-lg bg-[#0B1220] border border-white/15 text-[11px] font-mono text-amber-300 focus:outline-none focus:border-amber-400"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#06070A] border border-white/10">
            {(
              [
                { id: 'profit', label: 'Profit' },
                { id: 'breakeven', label: 'Break-even' },
                { id: 'unit_econ', label: 'Unit Econ' },
                { id: 'expenses', label: 'Expenses' },
              ] as Array<{ id: FinanceTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFinanceTab(t.id)}
                className={`py-1.5 px-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  financeTab === t.id
                    ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                    : 'text-[#8E9BB2] hover:text-[#F4F6FF] border border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {financeTab !== 'expenses' ? (
            <div className="space-y-3">
              {financeTab !== 'unit_econ' ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Unit Cost ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={unitCostInput}
                      onChange={(e) => {
                        setUnitCostInput(e.target.value);
                        const n = Number(e.target.value);
                        updateBusinessProfile({ unitCost: Number.isFinite(n) ? n : undefined });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Selling Price ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={sellingPriceInput}
                      onChange={(e) => {
                        setSellingPriceInput(e.target.value);
                        const n = Number(e.target.value);
                        updateBusinessProfile({ sellingPrice: Number.isFinite(n) ? n : undefined });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>

                  {financeTab === 'profit' ? (
                    <>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9AA5BD]">Units Sold</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={unitsSoldInput}
                          onChange={(e) => setUnitsSoldInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9AA5BD]">Extra/Delivery per Unit</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={extraCostPerUnitInput}
                          onChange={(e) => setExtraCostPerUnitInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9AA5BD]">Ad Spend ({currencySymbol})</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={adSpendInput}
                          onChange={(e) => setAdSpendInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9AA5BD]">Fixed Costs ({currencySymbol})</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={fixedCostsInput}
                          onChange={(e) => {
                            setFixedCostsInput(e.target.value);
                            const n = Number(e.target.value);
                            updateBusinessProfile({
                              monthlyFixedCosts: Number.isFinite(n) ? n : undefined,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9AA5BD]">Extra Var Cost / Unit</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={extraCostPerUnitInput}
                          onChange={(e) => setExtraCostPerUnitInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9AA5BD]">Monthly Fixed Costs</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={fixedCostsInput}
                          onChange={(e) => {
                            setFixedCostsInput(e.target.value);
                            const n = Number(e.target.value);
                            updateBusinessProfile({
                              monthlyFixedCosts: Number.isFinite(n) ? n : undefined,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                        />
                      </label>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Marketing Spend ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={adSpendInput}
                      onChange={(e) => setAdSpendInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">New Customers</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={newCustomersInput}
                      onChange={(e) => setNewCustomersInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Orders / Cust / Year</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={ordersPerYearInput}
                      onChange={(e) => setOrdersPerYearInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Lifespan (Years)</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={lifespanYearsInput}
                      onChange={(e) => setLifespanYearsInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Extra OPEX ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={operatingExpensesInput}
                      onChange={(e) => setOperatingExpensesInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Depr. / Amort. ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={depreciationInput}
                      onChange={(e) => setDepreciationInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Tax Rate (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={taxRatePctInput}
                      onChange={(e) => setTaxRatePctInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9AA5BD]">Avg Inventory ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={avgInventoryInput}
                      onChange={(e) => setAvgInventoryInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
                    />
                  </label>
                </div>
              )}

              {/* Exact Computed Metrics Grid */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {financeTab === 'profit' ? (
                  <>
                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">Gross Profit</p>
                      <p
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          calcResult.grossProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {formatMoney(calcResult.grossProfit, currency)}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        Margin: {calcResult.grossMarginPct !== null ? `${calcResult.grossMarginPct}%` : '—'}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">Markup &amp; ROI</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-amber-300">
                        {calcResult.markupPct !== null ? `${calcResult.markupPct}%` : '—'}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        ROI: {calcResult.roiPct !== null ? `${calcResult.roiPct}%` : '—'}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">Total Revenue</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-[#F4F6FF]">
                        {formatMoney(calcResult.revenue, currency)}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">Net Profit</p>
                      <p
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          calcResult.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {formatMoney(calcResult.netProfit, currency)}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        Net Margin:{' '}
                        {calcResult.netProfitMarginPct !== null
                          ? `${calcResult.netProfitMarginPct}%`
                          : '—'}
                      </p>
                    </div>
                  </>
                ) : financeTab === 'breakeven' ? (
                  <>
                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">Break-even Units</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-amber-300">
                        {calcResult.breakEvenUnits !== null ? `${calcResult.breakEvenUnits} units` : '—'}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">Break-even Sales</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-emerald-300">
                        {calcResult.breakEvenRevenue !== null
                          ? formatMoney(calcResult.breakEvenRevenue, currency)
                          : '—'}
                      </p>
                    </div>
                    <div className="col-span-2 p-2.5 rounded-lg border border-white/10 bg-[#0B1220] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#9AA5BD]">Contribution / Unit</span>
                      <span className="text-xs font-mono font-semibold tabular-nums text-[#F4F6FF]">
                        {formatMoney(calcResult.contributionMarginPerUnit, currency)} (
                        {calcResult.sellingPrice > 0
                          ? `${Math.round((calcResult.contributionMarginPerUnit / calcResult.sellingPrice) * 10000) / 100}%`
                          : '0%'}
                        )
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">EBITDA &amp; Operating Margin</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-emerald-300">
                        {formatMoney(calcResult.ebitda, currency)}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        Op Margin:{' '}
                        {calcResult.operatingMarginPct !== null
                          ? `${calcResult.operatingMarginPct}%`
                          : '—'}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">After-Tax Net Profit</p>
                      <p
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          calcResult.netProfitAfterTax >= 0 ? 'text-amber-300' : 'text-rose-300'
                        }`}
                      >
                        {formatMoney(calcResult.netProfitAfterTax, currency)}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        Tax: {formatMoney(calcResult.estimatedTax, currency)}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">ROAS &amp; CAC</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-[#F4F6FF]">
                        {calcResult.roas !== null ? `${calcResult.roas}x ROAS` : '—'}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        CAC: {calcResult.cac !== null ? formatMoney(calcResult.cac, currency) : '—'}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-lg border border-white/10 bg-[#0B1220]">
                      <p className="text-[10px] text-[#8E9BB2]">LTV &amp; Inventory Turn</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-emerald-300">
                        {calcResult.ltv !== null ? formatMoney(calcResult.ltv, currency) : '—'}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#9AA5BD]">
                        LTV:CAC {calcResult.ltvToCacRatio !== null ? `${calcResult.ltvToCacRatio}x` : '—'} · Inv{' '}
                        {calcResult.inventoryTurnover !== null
                          ? `${calcResult.inventoryTurnover}x`
                          : '—'}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {calcResult.notes.length > 0 && (
                <div className="space-y-1 text-[11px] text-amber-200/85 bg-amber-400/10 border border-amber-400/20 rounded-lg p-2.5">
                  {calcResult.notes.map((n, i) => (
                    <p key={i}>{n}</p>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={isStreaming}
                onClick={handleAnalyzeCalculatedNumbers}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-emerald-400/40 bg-emerald-500/12 text-emerald-200 text-xs font-medium hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
              >
                Ask FAIZA to Analyze Numbers
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <form onSubmit={handleAddExpense} className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={expenseTitle}
                    onChange={(e) => setExpenseTitle(e.target.value)}
                    placeholder="Expense name (e.g. Facebook Ads)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
                  />
                  <div className="flex gap-1.5">
                    <select
                      aria-label="Expense category"
                      value={expenseCategory}
                      onChange={(e) =>
                        setExpenseCategory(e.target.value as BusinessExpenseEntry['category'])
                      }
                      className="flex-1 px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-[11px] text-[#CBD5EA] focus:outline-none"
                    >
                      <option value="Operations">Operations</option>
                      <option value="Marketing">Marketing</option>
                      <option value="Inventory">Inventory</option>
                      <option value="Salary">Salary</option>
                      <option value="Delivery">Delivery</option>
                      <option value="Other">Other</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      placeholder="Amount"
                      className="w-24 px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/12 text-amber-200 text-xs font-medium hover:bg-amber-400/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Business Expense</span>
                </button>
              </form>

              {expenses.length === 0 ? (
                <p className="text-xs text-[#7E8BA4] py-2 text-center">
                  No expenses logged yet. Add real operating or ad costs above to track burn.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {expenses.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-white/10 bg-[#0B1220] text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#F4F6FF] truncate">{item.title}</p>
                        <p className="text-[10px] text-[#8E9BB2]">{item.category}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums text-emerald-300">
                          {formatMoney(item.amount, currency)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title}`}
                          onClick={() =>
                            setExpenses((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="p-1 text-[#8E9BB2] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] text-[#8E9BB2]">Total Logged Expenses</p>
                  <p className="text-sm font-mono font-semibold tabular-nums text-amber-300">
                    {formatMoney(totalLoggedExpenses, currency)}
                  </p>
                </div>
                {totalLoggedExpenses > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFixedCostsInput(String(totalLoggedExpenses));
                      updateBusinessProfile({ monthlyFixedCosts: totalLoggedExpenses });
                      setFinanceTab('breakeven');
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-emerald-400/40 bg-emerald-500/12 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                  >
                    Use in Break-even
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Universal Business Context Profile */}
        <section className="rounded-xl border border-white/10 bg-[#070B14] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#F4F6FF]">Universal Business Context</h2>
            <button
              type="button"
              disabled={savingMemory}
              onClick={() => void handleSaveProfileMemory()}
              className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline disabled:opacity-50"
            >
              <Save className="w-3 h-3" />
              <span>{savingMemory ? 'Saving...' : 'Save to Memory'}</span>
            </button>
          </div>
          {memorySavedNotice && (
            <p className="text-[11px] text-emerald-300">{memorySavedNotice}</p>
          )}
          <div className="grid grid-cols-1 gap-2">
            <input
              type="text"
              value={businessProfile.businessName || ''}
              onChange={(e) => updateBusinessProfile({ businessName: e.target.value })}
              placeholder="Business or Brand Name"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label="Industry category"
                value={businessProfile.industryCategory || ''}
                onChange={(e) =>
                  updateBusinessProfile({
                    industryCategory: (e.target.value || undefined) as
                      | BusinessIndustryCategory
                      | undefined,
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-[11px] text-[#CBD5EA] focus:outline-none focus:border-amber-400/70"
              >
                <option value="">Industry Cluster...</option>
                {INDUSTRY_CATEGORIES.map((ind) => (
                  <option key={ind.code} value={ind.code}>
                    {ind.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Revenue model"
                value={businessProfile.revenueModel || ''}
                onChange={(e) =>
                  updateBusinessProfile({
                    revenueModel: (e.target.value || undefined) as BusinessRevenueModel | undefined,
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-[11px] text-[#CBD5EA] focus:outline-none focus:border-amber-400/70"
              >
                <option value="">Revenue Model...</option>
                {REVENUE_MODELS.map((rm) => (
                  <option key={rm.code} value={rm.code}>
                    {rm.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={businessProfile.industrySubType || ''}
                onChange={(e) => updateBusinessProfile({ industrySubType: e.target.value })}
                placeholder="Specific Niche (e.g. SaaS, Clothing)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
              />
              <input
                type="text"
                value={businessProfile.countryOrMarket || ''}
                onChange={(e) => updateBusinessProfile({ countryOrMarket: e.target.value })}
                placeholder="Country / Market (e.g. Bangladesh)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
              />
            </div>
            <input
              type="text"
              value={businessProfile.productName || ''}
              onChange={(e) => updateBusinessProfile({ productName: e.target.value })}
              placeholder="Product or Service Offering"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
            />
            <input
              type="text"
              value={businessProfile.targetCustomer || ''}
              onChange={(e) => updateBusinessProfile({ targetCustomer: e.target.value })}
              placeholder="Target Customer Segment"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={businessProfile.startupCapital ?? ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateBusinessProfile({
                    startupCapital: e.target.value && Number.isFinite(n) ? n : undefined,
                  });
                }}
                placeholder={`Capital (${currencySymbol})`}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={businessProfile.marketingBudget ?? ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateBusinessProfile({
                    marketingBudget: e.target.value && Number.isFinite(n) ? n : undefined,
                  });
                }}
                placeholder={`Mkt Budget (${currencySymbol})`}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
              />
            </div>
            <input
              type="text"
              value={businessProfile.competitors || ''}
              onChange={(e) => updateBusinessProfile({ competitors: e.target.value })}
              placeholder="Key Competitors (optional)"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
            />
            <input
              type="text"
              value={businessProfile.currentChallenge || ''}
              onChange={(e) => updateBusinessProfile({ currentChallenge: e.target.value })}
              placeholder="Main Challenge (e.g. Low conversion, cash crunch)"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
            />
            <input
              type="text"
              value={businessProfile.businessGoal || ''}
              onChange={(e) => updateBusinessProfile({ businessGoal: e.target.value })}
              placeholder="Primary Strategic Goal"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
            />
          </div>
        </section>

        {/* Executive Business Report Generator */}
        <section className="rounded-xl border border-amber-400/20 bg-[#070B14] p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 className="text-xs font-semibold text-[#F4F6FF]">Executive Report Generator</h2>
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Report type"
              value={selectedReportType}
              onChange={(e) =>
                setSelectedReportType(e.target.value as (typeof REPORT_TYPES)[number])
              }
              className="flex-1 px-2.5 py-2 rounded-lg bg-[#0B1220] border border-white/15 text-xs text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleGenerateReport}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-amber-400/50 bg-amber-400/15 text-amber-200 text-xs font-medium hover:bg-amber-400/25 whitespace-nowrap disabled:opacity-50"
            >
              Generate
            </button>
          </div>
        </section>

        {/* Universal AI Strategy Modules */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[#A2A8BC]">Universal Intelligence Modules</h2>
            {businessTopic && (
              <button
                type="button"
                onClick={() => setBusinessTopic(null)}
                className="text-xs text-amber-300 hover:underline whitespace-nowrap"
              >
                Clear focus
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {STRATEGY_MODULES.map((mod) => {
              const Icon = mod.icon;
              const active = businessTopic === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => {
                    setBusinessTopic(mod.id);
                    void askWithBusinessContext(
                      mod.buildPrompt(businessProfileSummary),
                      mod.id
                    );
                  }}
                  className={`min-h-[46px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                    active
                      ? 'border-amber-400/65 bg-[#0E1629] text-[#F4F6FF]'
                      : 'border-white/10 bg-[#070B14] text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-amber-400/35'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[#0B1220] border border-amber-400/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-amber-300" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{mod.label}</p>
                    <p className="text-[11px] text-[#7D89A3] truncate">{mod.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <p className="text-[11px] leading-relaxed text-[#7E8BA4] border-t border-white/10 pt-3">
          FAIZA Business Brain provides strategic analysis and exact financial math as an AI strategist—not licensed CPA, tax, or legal advice.
        </p>
      </div>

      {/* Right Executive Strategy Conversation Workspace */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#06070A]">
        <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-amber-400/15 bg-[#090D16]/90 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC] truncate">
              Executive Strategy &amp; Financial Workspace
            </h2>
            <p className="text-xs text-[#9AA5BD] truncate">
              <span>{businessTopic || 'Universal Business Intelligence Brain X'}</span>
              {businessProfile.businessName && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-amber-300">{businessProfile.businessName}</span>
                </>
              )}
              {businessProfile.industrySubType && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-emerald-300">{businessProfile.industrySubType}</span>
                </>
              )}
              <span aria-hidden="true"> · </span>
              <span className="font-mono">{currency}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSessionDrawerOpen(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0B1220] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] whitespace-nowrap"
            >
              Threads
            </button>
            <button
              type="button"
              onClick={() => {
                void createNewConversation().then(() => setActivePage('business'));
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/45 bg-[#0B1220] text-xs font-medium text-amber-300 hover:border-amber-400 whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
              <span>New Brief</span>
            </button>
            <button
              type="button"
              onClick={() => {
                deactivateBusinessMode();
                setActivePage('hud');
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#06070A] text-xs text-[#CBD5EA] hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Exit Business</span>
            </button>
          </div>
        </div>

        {/* Quick Bangla / Banglish / English Business Prompts */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#090D16]/50 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-xs font-medium text-amber-300 shrink-0 whitespace-nowrap">
            Ask:
          </span>
          {QUICK_BUSINESS_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isStreaming}
              onClick={() => void askWithBusinessContext(prompt)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#0B1220] text-xs text-[#A2A8BC] hover:text-[#F8FAFC] hover:border-amber-400/50 whitespace-nowrap shrink-0 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        <ChatStream
          onStartEdit={(msg) => {
            setEditingMessage(msg);
            setDraftText(msg.content);
          }}
        />

        <ChatComposer
          editingMessage={editingMessage}
          onCancelEdit={() => {
            setEditingMessage(null);
            setDraftText('');
          }}
          draftText={draftText}
          setDraftText={setDraftText}
        />
      </div>
    </div>
  );
};
