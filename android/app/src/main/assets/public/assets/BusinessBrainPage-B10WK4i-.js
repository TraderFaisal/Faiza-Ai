import { O as apiClient, W as __toESM, a as require_jsx_runtime, c as formatMoney, i as useFaiza, l as getCurrencySymbol, o as calculateBusinessMetrics, t as createLucideIcon, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { $ as Plus, C as ChatComposer, F as Trash2, Kt as Calculator, Lt as Compass, Ot as FileText, P as TrendingUp, Y as RotateCcw, b as ChatStream, bt as Layers, i as HologramStage, nt as PhoneCall, pt as MessageSquarePlus, qt as Briefcase, tn as Activity } from "./index-BuE_WB2o.js";
import { t as Megaphone } from "./megaphone-Dl7GM9cb.js";
import { t as MessageCircle } from "./message-circle-BhA85_hj.js";
import { t as Save } from "./save-Ci9-RhgI.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Lightbulb = createLucideIcon("lightbulb", [
	["path", {
		d: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5",
		key: "1gvzjb"
	}],
	["path", {
		d: "M9 18h6",
		key: "x1upvd"
	}],
	["path", {
		d: "M10 22h4",
		key: "ceow96"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Rocket = createLucideIcon("rocket", [
	["path", {
		d: "M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z",
		key: "m3kijz"
	}],
	["path", {
		d: "m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z",
		key: "1fmvmk"
	}],
	["path", {
		d: "M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0",
		key: "1f8sc4"
	}],
	["path", {
		d: "M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5",
		key: "qeys4"
	}]
]);
// src/pages/Business/BusinessBrainPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var EXPENSES_STORAGE_KEY = "faiza_business_expenses_v1";
var CURRENCIES = [
	{
		code: "BDT",
		label: "BDT (৳)"
	},
	{
		code: "USD",
		label: "USD ($)"
	},
	{
		code: "EUR",
		label: "EUR (€)"
	},
	{
		code: "GBP",
		label: "GBP (£)"
	},
	{
		code: "INR",
		label: "INR (₹)"
	}
];
var INDUSTRY_CATEGORIES = [
	{
		code: "retail_traditional",
		label: "Retail, Food & Traditional Shops"
	},
	{
		code: "digital_online",
		label: "E-Commerce, SaaS & Digital Online"
	},
	{
		code: "manufacturing",
		label: "Manufacturing & Production"
	},
	{
		code: "services",
		label: "Consulting, Agency & Services"
	},
	{
		code: "agriculture",
		label: "Agriculture, Dairy, Poultry & Fisheries"
	},
	{
		code: "b2b_industrial",
		label: "B2B, Import/Export & Logistics"
	},
	{
		code: "real_estate",
		label: "Real Estate & Construction"
	},
	{
		code: "media_creative",
		label: "Media, Creator & Events"
	},
	{
		code: "finance_investment",
		label: "Finance, Fintech & Investment"
	},
	{
		code: "emerging_tech",
		label: "AI, Clean Tech & Emerging Tech"
	},
	{
		code: "other",
		label: "Other / Custom Industry"
	}
];
var REVENUE_MODELS = [
	{
		code: "one_time",
		label: "One-Time Product / Service Sales"
	},
	{
		code: "subscription",
		label: "Subscription / Recurring Membership"
	},
	{
		code: "commission",
		label: "Commission / Brokerage"
	},
	{
		code: "marketplace",
		label: "Two-Sided Marketplace"
	},
	{
		code: "retainer",
		label: "Monthly Retainer / Agency"
	},
	{
		code: "wholesale",
		label: "Wholesale & Distribution"
	},
	{
		code: "freemium",
		label: "Freemium -> Paid Upgrade"
	},
	{
		code: "usage_based",
		label: "Usage-Based / Pay-Per-Use"
	},
	{
		code: "rental",
		label: "Rental / Leasing"
	},
	{
		code: "licensing",
		label: "Licensing / IP Royalty"
	},
	{
		code: "advertising",
		label: "Advertising / Sponsorship"
	},
	{
		code: "transaction_fee",
		label: "Transaction Fee"
	},
	{
		code: "franchise",
		label: "Franchise Model"
	},
	{
		code: "recurring_service",
		label: "Recurring Maintenance / Service"
	}
];
var REPORT_TYPES = [
	"Business Plan",
	"SWOT Analysis",
	"Financial Report",
	"Market & Competitor Report",
	"Marketing & Growth Plan",
	"Sales Conversion Report",
	"Operations & SOP Manual",
	"Investment Proposal",
	"Executive Summary"
];
var STRATEGY_MODULES = [
	{
		id: "Universal Idea & Model Analyzer",
		label: "Universal Idea & Model Analyzer",
		subtitle: "12 business levers, 6 analysis pillars & risk check",
		icon: Lightbulb,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (Universal Business Intelligence Brain X). Evaluate this business idea/model${ctx ? ` (${ctx})` : ""}: analyze all 6 pillars (Market Opportunity, Business Economics, Operational Feasibility, Competitive Advantage, Risks, Growth Potential), check the 12 core business model levers, ask for any missing numbers, and deliver an honest 8-section executive evaluation.`
	},
	{
		id: "Startup Builder (0 → Launch)",
		label: "Startup Builder (0 → Launch)",
		subtitle: "15-step capital-realistic roadmap from zero to first sales",
		icon: Rocket,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (Startup Founder & Architect). Build a realistic 15-step 0-to-Launch startup roadmap${ctx ? ` for ${ctx}` : ""} matched strictly to available capital: validation, customer discovery, niche positioning, sourcing/MVP, pricing, pilot sales funnel, SOPs, and Day-1 to Day-30 execution milestones.`
	},
	{
		id: "Growth Bottleneck Diagnostic",
		label: "Growth Bottleneck Diagnostic",
		subtitle: "Find exact root causes of slow sales, low profit, or burn",
		icon: Activity,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (CEO Turnaround & Diagnostic Specialist). Run a root-cause diagnostic${ctx ? ` for ${ctx}` : ""} across Demand, Traffic, Conversion, Pricing/Margins, Product/Return Rate, Trust, Cash Flow/Inventory, Operations, Competition, and Execution. Ask sharp diagnostic questions if metrics are missing and rank the top 3 fixes by ROI.`
	},
	{
		id: "Market & Competitor Research",
		label: "Market & Competitor Research",
		subtitle: "Live web-backed market benchmarks & differentiation gaps",
		icon: Compass,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (Market Research Analyst). Research and structure competitive intelligence${ctx ? ` for ${ctx}` : ""}: identify verified market demand drivers, real competitor positioning gaps, pricing benchmarks, and customer willingness-to-pay tests using web search where needed—never fabricating unverified statistics.`
	},
	{
		id: "Marketing & Customer Psychology",
		label: "Marketing & Customer Psychology",
		subtitle: "Funnel, offer hooks, CAC vs LTV & retention triggers",
		icon: Megaphone,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (Marketing & Sales Director). Design a high-converting marketing & customer psychology strategy${ctx ? ` for ${ctx}` : ""}: core customer desires/objections, trust triggers, irresistible offer structure, organic + paid channel plan, CAC control, LTV expansion, and weekly KPIs.`
	},
	{
		id: "Operations, Supply Chain & SOPs",
		label: "Operations, Supply Chain & SOPs",
		subtitle: "Daily workflow SOPs, QC, vendor control & automation",
		icon: Layers,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (Operations Manager & Automation Architect). Build practical SOPs and operational controls${ctx ? ` for ${ctx}` : ""}: order/delivery workflow, inventory & supplier backup rules, quality control checkpoints, bottleneck elimination, and low-cost automation steps.`
	},
	{
		id: "CEO 90-Day Strategy & Scenarios",
		label: "CEO 90-Day Strategy & Scenarios",
		subtitle: "Best / Realistic / Worst cases, cashflow & 90-day plan",
		icon: TrendingUp,
		buildPrompt: (ctx) => `Act as FAIZA Business Brain (CEO Advisor). Build an executive 90-day operating strategy${ctx ? ` for ${ctx}` : ""}: compare Best-case, Realistic, and Worst-case scenarios, separate cash flow from paper profit, warn of critical failure risks, and set clear 7-day, 30-day, and 90-day success metrics.`
	}
];
var QUICK_BUSINESS_PROMPTS = [
	"১০০ টাকায় কিনে ১৫০ টাকায় বিক্রি করলে লাভ কত শতাংশ?",
	"আমার ৫০,০০০ টাকা পুঁজিতে ই-কমার্স আইডিয়া যাচাই করো",
	"আমার ব্যবসা গ্রো করছে না — আসল সমস্যা কোথায় বের করো",
	"Calculate ROAS, CAC, LTV & break-even for my business",
	"Give me a step-by-step 0-to-Launch startup roadmap"
];
function loadExpenses() {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(EXPENSES_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((item) => Boolean(item) && typeof item.id === "string" && typeof item.title === "string" && typeof item.category === "string" && typeof item.date === "string" && typeof item.amount === "number" && Number.isFinite(item.amount));
	} catch {
		return [];
	}
}
var BusinessBrainPage = () => {
	const { businessModeGlobal, businessTopic, setBusinessTopic, businessProfile, updateBusinessProfile, activateBusinessMode, deactivateBusinessMode, setCallModeOpen, toggleContinuousVoice, continuousVoiceActive, sendMessage, isStreaming, createNewConversation, setSessionDrawerOpen, setActivePage, jarvisState, currentEmotion, audioLevel, avatarGesture, restorePreviousAvatarMode, preferences } = useFaiza();
	const [editingMessage, setEditingMessage] = (0, import_react.useState)(null);
	const [draftText, setDraftText] = (0, import_react.useState)("");
	const [controlsFocused, setControlsFocused] = (0, import_react.useState)(false);
	const [selectedReportType, setSelectedReportType] = (0, import_react.useState)("Business Plan");
	const [financeTab, setFinanceTab] = (0, import_react.useState)("profit");
	const [unitCostInput, setUnitCostInput] = (0, import_react.useState)(() => businessProfile.unitCost !== void 0 ? String(businessProfile.unitCost) : "100");
	const [sellingPriceInput, setSellingPriceInput] = (0, import_react.useState)(() => businessProfile.sellingPrice !== void 0 ? String(businessProfile.sellingPrice) : "150");
	const [unitsSoldInput, setUnitsSoldInput] = (0, import_react.useState)("1");
	const [extraCostPerUnitInput, setExtraCostPerUnitInput] = (0, import_react.useState)("0");
	const [adSpendInput, setAdSpendInput] = (0, import_react.useState)("0");
	const [fixedCostsInput, setFixedCostsInput] = (0, import_react.useState)(() => businessProfile.monthlyFixedCosts !== void 0 ? String(businessProfile.monthlyFixedCosts) : "0");
	const [operatingExpensesInput, setOperatingExpensesInput] = (0, import_react.useState)("0");
	const [depreciationInput, setDepreciationInput] = (0, import_react.useState)("0");
	const [taxRatePctInput, setTaxRatePctInput] = (0, import_react.useState)("0");
	const [newCustomersInput, setNewCustomersInput] = (0, import_react.useState)("0");
	const [ordersPerYearInput, setOrdersPerYearInput] = (0, import_react.useState)("2");
	const [lifespanYearsInput, setLifespanYearsInput] = (0, import_react.useState)("1");
	const [avgInventoryInput, setAvgInventoryInput] = (0, import_react.useState)("0");
	const [expenses, setExpenses] = (0, import_react.useState)(loadExpenses);
	const [expenseTitle, setExpenseTitle] = (0, import_react.useState)("");
	const [expenseCategory, setExpenseCategory] = (0, import_react.useState)("Operations");
	const [expenseAmount, setExpenseAmount] = (0, import_react.useState)("");
	const [savingMemory, setSavingMemory] = (0, import_react.useState)(false);
	const [memorySavedNotice, setMemorySavedNotice] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		try {
			window.localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
		} catch {}
	}, [expenses]);
	const currency = businessProfile.currency || "BDT";
	const currencySymbol = getCurrencySymbol(currency);
	const calcResult = (0, import_react.useMemo)(() => {
		const num = (val) => {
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
			investmentCapital: businessProfile.startupCapital && businessProfile.startupCapital > 0 ? businessProfile.startupCapital : void 0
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
		unitsSoldInput
	]);
	const totalLoggedExpenses = (0, import_react.useMemo)(() => expenses.reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0), [expenses]);
	const businessProfileSummary = (0, import_react.useMemo)(() => {
		return [
			businessProfile.businessName,
			businessProfile.industrySubType || businessProfile.productName,
			businessProfile.revenueModel ? `Model: ${businessProfile.revenueModel}` : "",
			businessProfile.countryOrMarket ? `Market: ${businessProfile.countryOrMarket}` : "",
			businessProfile.targetCustomer ? `Target: ${businessProfile.targetCustomer}` : "",
			businessProfile.startupCapital ? `Capital: ${formatMoney(businessProfile.startupCapital, currency)}` : "",
			businessProfile.currentChallenge ? `Challenge: ${businessProfile.currentChallenge}` : ""
		].filter(Boolean).join(" | ");
	}, [
		businessProfile.businessName,
		businessProfile.countryOrMarket,
		businessProfile.currentChallenge,
		businessProfile.industrySubType,
		businessProfile.productName,
		businessProfile.revenueModel,
		businessProfile.startupCapital,
		businessProfile.targetCustomer,
		currency
	]);
	const askWithBusinessContext = async (prompt, topicOverride) => {
		if (isStreaming) return;
		await sendMessage({
			text: prompt,
			companionContext: {
				mode: "business",
				mood: "business",
				businessTopic: topicOverride ?? businessTopic ?? void 0,
				businessProfile
			}
		});
	};
	const handleAnalyzeCalculatedNumbers = () => {
		const unitCost = Number(unitCostInput) || 0;
		const sellingPrice = Number(sellingPriceInput) || 0;
		const units = Number(unitsSoldInput) || 1;
		const summaryPrompt = `Review these exact business financial & unit economics numbers (${currency}): Unit Cost=${formatMoney(unitCost, currency)}, Selling Price=${formatMoney(sellingPrice, currency)}, Units=${units}, Delivery/Extra per unit=${formatMoney(Number(extraCostPerUnitInput) || 0, currency)}, Marketing Spend=${formatMoney(Number(adSpendInput) || 0, currency)}, Fixed Costs=${formatMoney(Number(fixedCostsInput) || 0, currency)}, OPEX=${formatMoney(Number(operatingExpensesInput) || 0, currency)}. Computed Gross Profit=${formatMoney(calcResult.grossProfit, currency)} (${calcResult.grossMarginPct ?? 0}% margin, ${calcResult.markupPct ?? 0}% markup), EBITDA=${formatMoney(calcResult.ebitda, currency)}, Net Profit After Tax=${formatMoney(calcResult.netProfitAfterTax, currency)}, ROI=${calcResult.roiPct !== null ? `${calcResult.roiPct}%` : "N/A"}, ROAS=${calcResult.roas !== null ? `${calcResult.roas}x` : "N/A"}, CAC=${calcResult.cac !== null ? formatMoney(calcResult.cac, currency) : "N/A"}, LTV=${calcResult.ltv !== null ? formatMoney(calcResult.ltv, currency) : "N/A"}, LTV:CAC=${calcResult.ltvToCacRatio !== null ? `${calcResult.ltvToCacRatio}x` : "N/A"}, Inventory Turnover=${calcResult.inventoryTurnover !== null ? `${calcResult.inventoryTurnover}x` : "N/A"}, Break-even=${calcResult.breakEvenUnits !== null ? `${calcResult.breakEvenUnits} units (${formatMoney(calcResult.breakEvenRevenue ?? 0, currency)})` : "N/A"}. Give a CEO-level diagnosis on margin health, cash flow vs paper profit risks, CAC/LTV sustainability, and concrete pricing or cost moves.`;
		setBusinessTopic("Financial & Unit Economics Review");
		askWithBusinessContext(summaryPrompt, "Financial & Unit Economics Review");
	};
	const handleGenerateReport = () => {
		const prompt = `Generate an executive-ready "${selectedReportType}"${businessProfileSummary ? ` for: ${businessProfileSummary}` : ""}. Include verified figures provided (${currency}: Unit Cost=${formatMoney(calcResult.unitCost, currency)}, Selling Price=${formatMoney(calcResult.sellingPrice, currency)}, Gross Margin=${calcResult.grossMarginPct ?? 0}%, Net Profit After Tax=${formatMoney(calcResult.netProfitAfterTax, currency)}), explicitly separate Verified Facts vs Assumptions vs Estimates, flag any missing inputs clearly, and organize using the 8-section executive structure.`;
		setBusinessTopic(selectedReportType);
		askWithBusinessContext(prompt, selectedReportType);
	};
	const handleAddExpense = (e) => {
		e.preventDefault();
		const title = expenseTitle.trim();
		const amt = Number(expenseAmount);
		if (!title || !Number.isFinite(amt) || amt <= 0) return;
		setExpenses((prev) => [{
			id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
			title,
			category: expenseCategory,
			amount: Math.round(amt * 100) / 100,
			date: (/* @__PURE__ */ new Date()).toISOString()
		}, ...prev]);
		setExpenseTitle("");
		setExpenseAmount("");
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
				businessProfile.startupCapital && `Capital: ${currencySymbol}${businessProfile.startupCapital}`,
				unitCostInput && `Unit Cost: ${currencySymbol}${unitCostInput}`,
				sellingPriceInput && `Selling Price: ${currencySymbol}${sellingPriceInput}`,
				fixedCostsInput && `Monthly Fixed Costs: ${currencySymbol}${fixedCostsInput}`,
				businessProfile.marketingBudget && `Marketing Budget: ${currencySymbol}${businessProfile.marketingBudget}`,
				businessProfile.competitors && `Competitors: ${businessProfile.competitors}`,
				businessProfile.currentChallenge && `Challenge: ${businessProfile.currentChallenge}`,
				businessProfile.businessGoal && `Goal: ${businessProfile.businessGoal}`
			].filter(Boolean).join(" | ");
			await apiClient.createMemory({
				title: businessProfile.businessName ? `Business Context: ${businessProfile.businessName}` : "FAIZA Business Profile",
				memoryType: "PROJECTS",
				memoryContent: content || "Active Business Brain workspace profile.",
				importance: 4,
				isPinned: true
			});
			setMemorySavedNotice("Saved to FAIZA Memory");
			setTimeout(() => setMemorySavedNotice(null), 2600);
		} catch {
			setMemorySavedNotice("Could not save right now");
		} finally {
			setSavingMemory(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#06070A] text-[#F4F6FF]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			onFocusCapture: () => setControlsFocused(true),
			onBlurCapture: (e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setControlsFocused(false);
			},
			className: `w-full lg:w-[420px] xl:w-[450px] shrink-0 overflow-y-auto overscroll-contain border-b lg:border-b-0 lg:border-r border-amber-400/15 bg-[#090D16]/95 p-4 sm:p-5 space-y-5 max-h-[45dvh] lg:max-h-none ${controlsFocused ? "" : "max-lg:[[data-keyboard-open='true']_&]:hidden"}`,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-amber-400/25 bg-gradient-to-b from-[#0C1324] to-[#070910] p-4 space-y-3.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Briefcase, { className: "w-4 h-4 text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
										className: "font-display text-base font-semibold text-[#F8FAFC] truncate",
										children: "FAIZA Business Brain X"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										if (businessModeGlobal) deactivateBusinessMode();
										else activateBusinessMode({ switchAvatar: true });
									},
									className: `min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${businessModeGlobal ? "border-amber-400/70 bg-amber-400/15 text-amber-200" : "border-white/15 bg-[#06070A] text-[#A2A8BC] hover:text-[#F8FAFC]"}`,
									children: businessModeGlobal ? "Business Mood ON" : "Activate Mood"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#9AA5BD]",
								children: "Universal Business Intelligence · Finance · Strategy · Diagnostics"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HologramStage, {
							mode: "businessman",
							state: jarvisState,
							emotion: currentEmotion,
							audioLevel,
							gesture: avatarGesture,
							accentColor: preferences.accentColor,
							animationIntensity: preferences.animationIntensity,
							sizePx: 172,
							heightCss: "clamp(180px, 26dvh, 240px)",
							showStateBadge: true,
							onReturnPreviousMode: () => {
								restorePreviousAvatarMode();
								setActivePage("hud");
							},
							onClick: () => setCallModeOpen(true)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setCallModeOpen(true),
								className: "min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-[#06070A] text-xs font-semibold hover:brightness-105 transition-all whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneCall, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Briefing" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void toggleContinuousVoice(),
								className: `min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${continuousVoiceActive ? "border-emerald-400 bg-emerald-500/15 text-emerald-200" : "border-white/15 bg-[#06070A] text-[#F4F6FF] hover:border-amber-400/50"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: continuousVoiceActive ? "Stop Mic" : "Hands-Free Mic" })]
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-white/10 bg-[#070B14] p-3.5 space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, { className: "w-4 h-4 text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xs font-semibold tracking-wide text-[#F4F6FF]",
									children: "Universal Financial Engine"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								"aria-label": "Business currency",
								value: currency,
								onChange: (e) => updateBusinessProfile({ currency: e.target.value }),
								className: "px-2 py-1 rounded-lg bg-[#0B1220] border border-white/15 text-[11px] font-mono text-amber-300 focus:outline-none focus:border-amber-400",
								children: CURRENCIES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: c.code,
									children: c.label
								}, c.code))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#06070A] border border-white/10",
							children: [
								{
									id: "profit",
									label: "Profit"
								},
								{
									id: "breakeven",
									label: "Break-even"
								},
								{
									id: "unit_econ",
									label: "Unit Econ"
								},
								{
									id: "expenses",
									label: "Expenses"
								}
							].map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setFinanceTab(t.id),
								className: `py-1.5 px-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${financeTab === t.id ? "bg-amber-400/20 text-amber-200 border border-amber-400/40" : "text-[#8E9BB2] hover:text-[#F4F6FF] border border-transparent"}`,
								children: t.label
							}, t.id))
						}),
						financeTab !== "expenses" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [
								financeTab !== "unit_econ" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: [
													"Unit Cost (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: unitCostInput,
												onChange: (e) => {
													setUnitCostInput(e.target.value);
													const n = Number(e.target.value);
													updateBusinessProfile({ unitCost: Number.isFinite(n) ? n : void 0 });
												},
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: [
													"Selling Price (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: sellingPriceInput,
												onChange: (e) => {
													setSellingPriceInput(e.target.value);
													const n = Number(e.target.value);
													updateBusinessProfile({ sellingPrice: Number.isFinite(n) ? n : void 0 });
												},
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										financeTab === "profit" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-[#9AA5BD]",
													children: "Units Sold"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													min: "0",
													step: "1",
													value: unitsSoldInput,
													onChange: (e) => setUnitsSoldInput(e.target.value),
													className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-[#9AA5BD]",
													children: "Extra/Delivery per Unit"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													min: "0",
													step: "any",
													value: extraCostPerUnitInput,
													onChange: (e) => setExtraCostPerUnitInput(e.target.value),
													className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-[11px] text-[#9AA5BD]",
													children: [
														"Ad Spend (",
														currencySymbol,
														")"
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													min: "0",
													step: "any",
													value: adSpendInput,
													onChange: (e) => setAdSpendInput(e.target.value),
													className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-[11px] text-[#9AA5BD]",
													children: [
														"Fixed Costs (",
														currencySymbol,
														")"
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "number",
													min: "0",
													step: "any",
													value: fixedCostsInput,
													onChange: (e) => {
														setFixedCostsInput(e.target.value);
														const n = Number(e.target.value);
														updateBusinessProfile({ monthlyFixedCosts: Number.isFinite(n) ? n : void 0 });
													},
													className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
												})]
											})
										] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "Extra Var Cost / Unit"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: extraCostPerUnitInput,
												onChange: (e) => setExtraCostPerUnitInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "Monthly Fixed Costs"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: fixedCostsInput,
												onChange: (e) => {
													setFixedCostsInput(e.target.value);
													const n = Number(e.target.value);
													updateBusinessProfile({ monthlyFixedCosts: Number.isFinite(n) ? n : void 0 });
												},
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										})] })
									]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: [
													"Marketing Spend (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: adSpendInput,
												onChange: (e) => setAdSpendInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "New Customers"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "1",
												value: newCustomersInput,
												onChange: (e) => setNewCustomersInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "Orders / Cust / Year"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: ordersPerYearInput,
												onChange: (e) => setOrdersPerYearInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "Lifespan (Years)"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: lifespanYearsInput,
												onChange: (e) => setLifespanYearsInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: [
													"Extra OPEX (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: operatingExpensesInput,
												onChange: (e) => setOperatingExpensesInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: [
													"Depr. / Amort. (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: depreciationInput,
												onChange: (e) => setDepreciationInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "Tax Rate (%)"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												max: "100",
												step: "any",
												value: taxRatePctInput,
												onChange: (e) => setTaxRatePctInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: [
													"Avg Inventory (",
													currencySymbol,
													")"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: avgInventoryInput,
												onChange: (e) => setAvgInventoryInput(e.target.value),
												className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] focus:outline-none focus:border-amber-400/70"
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-2 gap-2 pt-1",
									children: financeTab === "profit" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "Gross Profit"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: `text-sm font-mono font-semibold tabular-nums ${calcResult.grossProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`,
													children: formatMoney(calcResult.grossProfit, currency)
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: ["Margin: ", calcResult.grossMarginPct !== null ? `${calcResult.grossMarginPct}%` : "—"]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "Markup & ROI"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-sm font-mono font-semibold tabular-nums text-amber-300",
													children: calcResult.markupPct !== null ? `${calcResult.markupPct}%` : "—"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: ["ROI: ", calcResult.roiPct !== null ? `${calcResult.roiPct}%` : "—"]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[10px] text-[#8E9BB2]",
												children: "Total Revenue"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm font-mono font-semibold tabular-nums text-[#F4F6FF]",
												children: formatMoney(calcResult.revenue, currency)
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "Net Profit"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: `text-sm font-mono font-semibold tabular-nums ${calcResult.netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`,
													children: formatMoney(calcResult.netProfit, currency)
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: [
														"Net Margin:",
														" ",
														calcResult.netProfitMarginPct !== null ? `${calcResult.netProfitMarginPct}%` : "—"
													]
												})
											]
										})
									] }) : financeTab === "breakeven" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[10px] text-[#8E9BB2]",
												children: "Break-even Units"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm font-mono font-semibold tabular-nums text-amber-300",
												children: calcResult.breakEvenUnits !== null ? `${calcResult.breakEvenUnits} units` : "—"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[10px] text-[#8E9BB2]",
												children: "Break-even Sales"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm font-mono font-semibold tabular-nums text-emerald-300",
												children: calcResult.breakEvenRevenue !== null ? formatMoney(calcResult.breakEvenRevenue, currency) : "—"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "col-span-2 p-2.5 rounded-lg border border-white/10 bg-[#0B1220] flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] text-[#9AA5BD]",
												children: "Contribution / Unit"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-xs font-mono font-semibold tabular-nums text-[#F4F6FF]",
												children: [
													formatMoney(calcResult.contributionMarginPerUnit, currency),
													" (",
													calcResult.sellingPrice > 0 ? `${Math.round(calcResult.contributionMarginPerUnit / calcResult.sellingPrice * 1e4) / 100}%` : "0%",
													")"
												]
											})]
										})
									] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "EBITDA & Operating Margin"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-sm font-mono font-semibold tabular-nums text-emerald-300",
													children: formatMoney(calcResult.ebitda, currency)
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: [
														"Op Margin:",
														" ",
														calcResult.operatingMarginPct !== null ? `${calcResult.operatingMarginPct}%` : "—"
													]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "After-Tax Net Profit"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: `text-sm font-mono font-semibold tabular-nums ${calcResult.netProfitAfterTax >= 0 ? "text-amber-300" : "text-rose-300"}`,
													children: formatMoney(calcResult.netProfitAfterTax, currency)
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: ["Tax: ", formatMoney(calcResult.estimatedTax, currency)]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "ROAS & CAC"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-sm font-mono font-semibold tabular-nums text-[#F4F6FF]",
													children: calcResult.roas !== null ? `${calcResult.roas}x ROAS` : "—"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: ["CAC: ", calcResult.cac !== null ? formatMoney(calcResult.cac, currency) : "—"]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-white/10 bg-[#0B1220]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] text-[#8E9BB2]",
													children: "LTV & Inventory Turn"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-sm font-mono font-semibold tabular-nums text-emerald-300",
													children: calcResult.ltv !== null ? formatMoney(calcResult.ltv, currency) : "—"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[10px] font-mono tabular-nums text-[#9AA5BD]",
													children: [
														"LTV:CAC ",
														calcResult.ltvToCacRatio !== null ? `${calcResult.ltvToCacRatio}x` : "—",
														" · Inv",
														" ",
														calcResult.inventoryTurnover !== null ? `${calcResult.inventoryTurnover}x` : "—"
													]
												})
											]
										})
									] })
								}),
								calcResult.notes.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "space-y-1 text-[11px] text-amber-200/85 bg-amber-400/10 border border-amber-400/20 rounded-lg p-2.5",
									children: calcResult.notes.map((n, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: n }, i))
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: isStreaming,
									onClick: handleAnalyzeCalculatedNumbers,
									className: "w-full min-h-[40px] px-3 py-2 rounded-lg border border-emerald-400/40 bg-emerald-500/12 text-emerald-200 text-xs font-medium hover:bg-emerald-500/20 transition-colors disabled:opacity-50",
									children: "Ask FAIZA to Analyze Numbers"
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: handleAddExpense,
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: expenseTitle,
											onChange: (e) => setExpenseTitle(e.target.value),
											placeholder: "Expense name (e.g. Facebook Ads)",
											className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
												"aria-label": "Expense category",
												value: expenseCategory,
												onChange: (e) => setExpenseCategory(e.target.value),
												className: "flex-1 px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-[11px] text-[#CBD5EA] focus:outline-none",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "Operations",
														children: "Operations"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "Marketing",
														children: "Marketing"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "Inventory",
														children: "Inventory"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "Salary",
														children: "Salary"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "Delivery",
														children: "Delivery"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "Other",
														children: "Other"
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: "0",
												step: "any",
												value: expenseAmount,
												onChange: (e) => setExpenseAmount(e.target.value),
												placeholder: "Amount",
												className: "w-24 px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										className: "w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/12 text-amber-200 text-xs font-medium hover:bg-amber-400/20",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Add Business Expense" })]
									})]
								}),
								expenses.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-[#7E8BA4] py-2 text-center",
									children: "No expenses logged yet. Add real operating or ad costs above to track burn."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "space-y-1.5 max-h-40 overflow-y-auto pr-1",
									children: expenses.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-white/10 bg-[#0B1220] text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium text-[#F4F6FF] truncate",
												children: item.title
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[10px] text-[#8E9BB2]",
												children: item.category
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono tabular-nums text-emerald-300",
												children: formatMoney(item.amount, currency)
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												"aria-label": `Remove ${item.title}`,
												onClick: () => setExpenses((prev) => prev.filter((x) => x.id !== item.id)),
												className: "p-1 text-[#8E9BB2] hover:text-rose-400",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
											})]
										})]
									}, item.id))
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-2 border-t border-white/10 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[10px] text-[#8E9BB2]",
										children: "Total Logged Expenses"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-mono font-semibold tabular-nums text-amber-300",
										children: formatMoney(totalLoggedExpenses, currency)
									})] }), totalLoggedExpenses > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => {
											setFixedCostsInput(String(totalLoggedExpenses));
											updateBusinessProfile({ monthlyFixedCosts: totalLoggedExpenses });
											setFinanceTab("breakeven");
										},
										className: "min-h-[34px] px-2.5 py-1 rounded-lg border border-emerald-400/40 bg-emerald-500/12 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20",
										children: "Use in Break-even"
									})]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-white/10 bg-[#070B14] p-3.5 space-y-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-xs font-semibold text-[#F4F6FF]",
								children: "Universal Business Context"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: savingMemory,
								onClick: () => void handleSaveProfileMemory(),
								className: "inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline disabled:opacity-50",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingMemory ? "Saving..." : "Save to Memory" })]
							})]
						}),
						memorySavedNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-emerald-300",
							children: memorySavedNotice
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: businessProfile.businessName || "",
									onChange: (e) => updateBusinessProfile({ businessName: e.target.value }),
									placeholder: "Business or Brand Name",
									className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										"aria-label": "Industry category",
										value: businessProfile.industryCategory || "",
										onChange: (e) => updateBusinessProfile({ industryCategory: e.target.value || void 0 }),
										className: "w-full px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-[11px] text-[#CBD5EA] focus:outline-none focus:border-amber-400/70",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "",
											children: "Industry Cluster..."
										}), INDUSTRY_CATEGORIES.map((ind) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: ind.code,
											children: ind.label
										}, ind.code))]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										"aria-label": "Revenue model",
										value: businessProfile.revenueModel || "",
										onChange: (e) => updateBusinessProfile({ revenueModel: e.target.value || void 0 }),
										className: "w-full px-2 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-[11px] text-[#CBD5EA] focus:outline-none focus:border-amber-400/70",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "",
											children: "Revenue Model..."
										}), REVENUE_MODELS.map((rm) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: rm.code,
											children: rm.label
										}, rm.code))]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: businessProfile.industrySubType || "",
										onChange: (e) => updateBusinessProfile({ industrySubType: e.target.value }),
										placeholder: "Specific Niche (e.g. SaaS, Clothing)",
										className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: businessProfile.countryOrMarket || "",
										onChange: (e) => updateBusinessProfile({ countryOrMarket: e.target.value }),
										placeholder: "Country / Market (e.g. Bangladesh)",
										className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: businessProfile.productName || "",
									onChange: (e) => updateBusinessProfile({ productName: e.target.value }),
									placeholder: "Product or Service Offering",
									className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: businessProfile.targetCustomer || "",
									onChange: (e) => updateBusinessProfile({ targetCustomer: e.target.value }),
									placeholder: "Target Customer Segment",
									className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										step: "any",
										value: businessProfile.startupCapital ?? "",
										onChange: (e) => {
											const n = Number(e.target.value);
											updateBusinessProfile({ startupCapital: e.target.value && Number.isFinite(n) ? n : void 0 });
										},
										placeholder: `Capital (${currencySymbol})`,
										className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: "0",
										step: "any",
										value: businessProfile.marketingBudget ?? "",
										onChange: (e) => {
											const n = Number(e.target.value);
											updateBusinessProfile({ marketingBudget: e.target.value && Number.isFinite(n) ? n : void 0 });
										},
										placeholder: `Mkt Budget (${currencySymbol})`,
										className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs font-mono tabular-nums text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: businessProfile.competitors || "",
									onChange: (e) => updateBusinessProfile({ competitors: e.target.value }),
									placeholder: "Key Competitors (optional)",
									className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: businessProfile.currentChallenge || "",
									onChange: (e) => updateBusinessProfile({ currentChallenge: e.target.value }),
									placeholder: "Main Challenge (e.g. Low conversion, cash crunch)",
									className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: businessProfile.businessGoal || "",
									onChange: (e) => updateBusinessProfile({ businessGoal: e.target.value }),
									placeholder: "Primary Strategic Goal",
									className: "w-full px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-white/10 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-amber-400/70"
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-amber-400/20 bg-[#070B14] p-3.5 space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "w-4 h-4 text-amber-300 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-xs font-semibold text-[#F4F6FF]",
							children: "Executive Report Generator"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							"aria-label": "Report type",
							value: selectedReportType,
							onChange: (e) => setSelectedReportType(e.target.value),
							className: "flex-1 px-2.5 py-2 rounded-lg bg-[#0B1220] border border-white/15 text-xs text-[#F4F6FF] focus:outline-none focus:border-amber-400/70",
							children: REPORT_TYPES.map((rt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: rt,
								children: rt
							}, rt))
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: isStreaming,
							onClick: handleGenerateReport,
							className: "min-h-[38px] px-3 py-1.5 rounded-lg border border-amber-400/50 bg-amber-400/15 text-amber-200 text-xs font-medium hover:bg-amber-400/25 whitespace-nowrap disabled:opacity-50",
							children: "Generate"
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-xs font-medium text-[#A2A8BC]",
							children: "Universal Intelligence Modules"
						}), businessTopic && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setBusinessTopic(null),
							className: "text-xs text-amber-300 hover:underline whitespace-nowrap",
							children: "Clear focus"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2",
						children: STRATEGY_MODULES.map((mod) => {
							const Icon = mod.icon;
							const active = businessTopic === mod.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isStreaming,
								onClick: () => {
									setBusinessTopic(mod.id);
									askWithBusinessContext(mod.buildPrompt(businessProfileSummary), mod.id);
								},
								className: `min-h-[46px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${active ? "border-amber-400/65 bg-[#0E1629] text-[#F4F6FF]" : "border-white/10 bg-[#070B14] text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-amber-400/35"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "w-8 h-8 rounded-lg bg-[#0B1220] border border-amber-400/25 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4 text-amber-300" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold truncate",
										children: mod.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-[#7D89A3] truncate",
										children: mod.subtitle
									})]
								})]
							}, mod.id);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] leading-relaxed text-[#7E8BA4] border-t border-white/10 pt-3",
					children: "FAIZA Business Brain provides strategic analysis and exact financial math as an AI strategist—not licensed CPA, tax, or legal advice."
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex-1 flex flex-col min-w-0 min-h-0 bg-[#06070A]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 sm:px-6 py-3 border-b border-amber-400/15 bg-[#090D16]/90 flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-sm sm:text-base font-semibold text-[#F8FAFC] truncate",
							children: "Executive Strategy & Financial Workspace"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#9AA5BD] truncate",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: businessTopic || "Universal Business Intelligence Brain X" }),
								businessProfile.businessName && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: " · "
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-amber-300",
									children: businessProfile.businessName
								})] }),
								businessProfile.industrySubType && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: " · "
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-emerald-300",
									children: businessProfile.industrySubType
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: " · "
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono",
									children: currency
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setSessionDrawerOpen(true),
								className: "min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0B1220] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] whitespace-nowrap",
								children: "Threads"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									createNewConversation().then(() => setActivePage("business"));
								},
								className: "min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/45 bg-[#0B1220] text-xs font-medium text-amber-300 hover:border-amber-400 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquarePlus, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "New Brief" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									deactivateBusinessMode();
									setActivePage("hud");
								},
								className: "min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#06070A] text-xs text-[#CBD5EA] hover:text-white whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Exit Business" })]
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#090D16]/50 flex items-center gap-2 overflow-x-auto no-scrollbar",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-xs font-medium text-amber-300 shrink-0 whitespace-nowrap",
						children: "Ask:"
					}), QUICK_BUSINESS_PROMPTS.map((prompt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: isStreaming,
						onClick: () => void askWithBusinessContext(prompt),
						className: "min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#0B1220] text-xs text-[#A2A8BC] hover:text-[#F8FAFC] hover:border-amber-400/50 whitespace-nowrap shrink-0 transition-colors",
						children: prompt
					}, prompt))]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatStream, { onStartEdit: (msg) => {
					setEditingMessage(msg);
					setDraftText(msg.content);
				} }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatComposer, {
					editingMessage,
					onCancelEdit: () => {
						setEditingMessage(null);
						setDraftText("");
					},
					draftText,
					setDraftText
				})
			]
		})]
	});
};
export { BusinessBrainPage };
