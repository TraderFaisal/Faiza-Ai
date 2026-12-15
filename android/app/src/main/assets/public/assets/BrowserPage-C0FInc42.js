import { O as apiClient, W as __toESM, a as require_jsx_runtime, i as useFaiza, t as createLucideIcon, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { $ as Plus, B as Sparkles, D as X, Et as Globe, F as Trash2, J as Search, K as Settings, N as TriangleAlert, S as Markdown, St as History, W as ShieldCheck, Xt as BookOpen, _t as LoaderCircle, bt as Layers, en as ArrowRight, ft as MessageSquare, jt as ExternalLink, x as remarkGfm, xt as House, zt as Clock } from "./index-BuE_WB2o.js";
import { t as ArrowLeft } from "./arrow-left-D671-tRZ.js";
import { t as Languages } from "./languages-B2ANiWhB.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Bookmark = createLucideIcon("bookmark", [["path", {
	d: "m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z",
	key: "1fy3hk"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Columns2 = createLucideIcon("columns-2", [["rect", {
	width: "18",
	height: "18",
	x: "3",
	y: "3",
	rx: "2",
	key: "afitv7"
}], ["path", {
	d: "M12 3v18",
	key: "108xh3"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Link2 = createLucideIcon("link-2", [
	["path", {
		d: "M9 17H7A5 5 0 0 1 7 7h2",
		key: "8i5ue5"
	}],
	["path", {
		d: "M15 7h2a5 5 0 1 1 0 10h-2",
		key: "1b9ql8"
	}],
	["line", {
		x1: "8",
		x2: "16",
		y1: "12",
		y2: "12",
		key: "1jonct"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var RotateCw = createLucideIcon("rotate-cw", [["path", {
	d: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8",
	key: "1p45f6"
}], ["path", {
	d: "M21 3v5h-5",
	key: "1q7to0"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Star = createLucideIcon("star", [["path", {
	d: "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",
	key: "r04s7s"
}]]);
// src/pages/Browser/BrowserPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var STARTER_LINKS = [
	{
		title: "Wikipedia · Artificial Intelligence",
		url: "https://en.wikipedia.org/wiki/Artificial_intelligence"
	},
	{
		title: "Hacker News",
		url: "https://news.ycombinator.com"
	},
	{
		title: "MDN Web Docs",
		url: "https://developer.mozilla.org/en-US/"
	},
	{
		title: "Open-Meteo Weather API",
		url: "https://open-meteo.com/en/docs"
	},
	{
		title: "arXiv CS.AI Papers",
		url: "https://arxiv.org/list/cs.AI/recent"
	}
];
function looksLikeUrl(raw) {
	const s = raw.trim();
	if (!s || /\s/.test(s)) return false;
	if (/^https?:\/\//i.test(s)) return true;
	return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s);
}
var BrowserPage = () => {
	const { browserTabs, activeBrowserTabId, browserBookmarks, browserHistory, browserSettings, browserAiFeed, browserDomSignal, openBrowserUrl, searchInBrowser, createBrowserTab, closeBrowserTab, switchBrowserTab, goBackBrowserTab, goForwardBrowserTab, reloadBrowserTab, setBrowserTabViewMode, refreshBrowserLibrary, updateBrowserSettings, speakText } = useFaiza();
	const activeTab = (0, import_react.useMemo)(() => browserTabs.find((t) => t.id === activeBrowserTabId) || browserTabs[0], [activeBrowserTabId, browserTabs]);
	const [omnibar, setOmnibar] = (0, import_react.useState)(activeTab?.url || "");
	const [drawer, setDrawer] = (0, import_react.useState)("NONE");
	const [aiPanelOpen, setAiPanelOpen] = (0, import_react.useState)(true);
	const [aiQuestion, setAiQuestion] = (0, import_react.useState)("");
	const [aiAnswer, setAiAnswer] = (0, import_react.useState)("");
	const [aiActionLabel, setAiActionLabel] = (0, import_react.useState)("");
	const [aiBusy, setAiBusy] = (0, import_react.useState)(false);
	const [aiError, setAiError] = (0, import_react.useState)(null);
	const [translateLang, setTranslateLang] = (0, import_react.useState)("Bangla");
	const [homeUrlDraft, setHomeUrlDraft] = (0, import_react.useState)(browserSettings.homeUrl);
	const [savingSettings, setSavingSettings] = (0, import_react.useState)(false);
	const [confirmClearHistory, setConfirmClearHistory] = (0, import_react.useState)(false);
	const viewportRef = (0, import_react.useRef)(null);
	const omnibarRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		refreshBrowserLibrary();
	}, [refreshBrowserLibrary]);
	(0, import_react.useEffect)(() => {
		setHomeUrlDraft(browserSettings.homeUrl);
	}, [browserSettings.homeUrl]);
	(0, import_react.useEffect)(() => {
		if (!activeTab) return;
		if (activeTab.url.startsWith("faiza://search")) setOmnibar(activeTab.searchQuery || "");
		else setOmnibar(activeTab.url || "");
	}, [activeTab]);
	(0, import_react.useEffect)(() => {
		if (!browserDomSignal) return;
		const el = viewportRef.current;
		if (browserDomSignal.action === "scroll_down" && el) el.scrollBy({
			top: Math.max(320, el.clientHeight * .72),
			behavior: "smooth"
		});
		else if (browserDomSignal.action === "scroll_up" && el) el.scrollBy({
			top: -Math.max(320, el.clientHeight * .72),
			behavior: "smooth"
		});
		else if (browserDomSignal.action === "scroll_top" && el) el.scrollTo({
			top: 0,
			behavior: "smooth"
		});
		else if (browserDomSignal.action === "focus_search") {
			omnibarRef.current?.focus();
			omnibarRef.current?.select();
		}
	}, [browserDomSignal]);
	(0, import_react.useEffect)(() => {
		if (!browserAiFeed) return;
		setAiPanelOpen(true);
		setAiActionLabel(browserAiFeed.action);
		setAiAnswer(browserAiFeed.summary);
		setAiError(null);
	}, [browserAiFeed]);
	const currentUrl = activeTab?.pageData?.finalUrl || activeTab?.url || "";
	const activeBookmark = (0, import_react.useMemo)(() => browserBookmarks.find((b) => b.url === currentUrl) || null, [browserBookmarks, currentUrl]);
	const loadedPageTabs = (0, import_react.useMemo)(() => browserTabs.filter((t) => Boolean(t.pageData && t.pageData.textContent)), [browserTabs]);
	const handleNavigateSubmit = async (e) => {
		e.preventDefault();
		const raw = omnibar.trim();
		if (!raw) return;
		if (looksLikeUrl(raw)) await openBrowserUrl(raw);
		else await searchInBrowser(raw);
	};
	const handleToggleBookmark = async () => {
		if (!currentUrl || currentUrl.startsWith("faiza://")) return;
		if (activeBookmark) await apiClient.deleteBrowserBookmark(activeBookmark.id);
		else await apiClient.addBrowserBookmark({
			url: currentUrl,
			title: activeTab?.pageData?.title || activeTab?.title || currentUrl,
			folder: "General"
		});
		await refreshBrowserLibrary();
	};
	const runAiOnCurrentPage = async (mode, questionOverride) => {
		if (!activeTab?.pageData) {
			setAiError("Open a webpage first so FAIZA can read its content.");
			return;
		}
		setAiPanelOpen(true);
		setAiBusy(true);
		setAiError(null);
		setAiActionLabel(mode === "qa" ? "Page Q&A" : mode === "translate" ? `Translate (${translateLang})` : mode.toUpperCase());
		try {
			const res = await apiClient.browserAskAi({
				mode,
				url: activeTab.pageData.finalUrl,
				title: activeTab.pageData.title,
				textContent: activeTab.pageData.textContent,
				question: questionOverride ?? aiQuestion,
				targetLanguage: translateLang
			});
			if (!res.success) setAiError(res.error || "AI analysis failed.");
			else {
				setAiAnswer(res.answer);
				if (mode === "qa") setAiQuestion("");
			}
		} catch (err) {
			setAiError(err instanceof Error ? err.message : "Unable to analyze webpage.");
		} finally {
			setAiBusy(false);
		}
	};
	const handleCompareOpenTabs = async () => {
		if (loadedPageTabs.length < 2) {
			setAiError("Open at least 2 webpages in separate tabs to compare them.");
			return;
		}
		setAiPanelOpen(true);
		setAiBusy(true);
		setAiError(null);
		setAiActionLabel(`Compare ${Math.min(4, loadedPageTabs.length)} Open Tabs`);
		try {
			const res = await apiClient.browserAskAi({
				mode: "compare",
				comparePages: loadedPageTabs.slice(0, 4).map((t) => ({
					title: t.pageData.title || t.title,
					url: t.pageData.finalUrl,
					textContent: t.pageData.textContent
				}))
			});
			if (!res.success) setAiError(res.error || "Comparison failed.");
			else setAiAnswer(res.answer);
		} catch (err) {
			setAiError(err instanceof Error ? err.message : "Failed to compare open tabs.");
		} finally {
			setAiBusy(false);
		}
	};
	const handleSaveBrowserSettings = async (e) => {
		e.preventDefault();
		setSavingSettings(true);
		try {
			await updateBrowserSettings({ homeUrl: homeUrlDraft.trim() || browserSettings.homeUrl });
		} finally {
			setSavingSettings(false);
		}
	};
	const recentSearchEntries = (0, import_react.useMemo)(() => browserHistory.filter((h) => h.entryType === "SEARCH").slice(0, 12), [browserHistory]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "shrink-0 px-3 pt-2 pb-1.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex items-center gap-1.5 overflow-x-auto",
				children: [browserTabs.map((tab) => {
					const isActive = tab.id === activeTab?.id;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `group flex items-center gap-2 max-w-[210px] min-w-[130px] px-2.5 py-1.5 rounded-lg border text-xs transition-colors shrink-0 ${isActive ? "bg-slate-100 dark:bg-[#141B34] border-[#77DDF7]/60 text-slate-900 dark:text-white" : "bg-transparent border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100/70 dark:hover:bg-white/5"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => switchBrowserTab(tab.id),
							className: "flex items-center gap-1.5 flex-1 min-w-0 text-left",
							children: [tab.loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 text-[#77DDF7] animate-spin shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-3.5 h-3.5 text-[#77DDF7] shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "truncate font-medium",
								children: tab.title || "New Tab"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => closeBrowserTab(tab.id),
							"aria-label": `Close ${tab.title}`,
							className: "p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/15 text-slate-400 hover:text-rose-400 shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3 h-3" })
						})]
					}, tab.id);
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => createBrowserTab(),
					"aria-label": "New Browser Tab",
					title: "New Tab",
					className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-white/20 text-xs text-slate-600 dark:text-[#9AA8C7] hover:border-[#77DDF7] hover:text-[#77DDF7] shrink-0 whitespace-nowrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:inline",
						children: "New Tab"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "shrink-0 px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B1020]/95 flex flex-wrap lg:flex-nowrap items-center gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void goBackBrowserTab(),
								disabled: !activeTab || activeTab.historyIndex <= 0,
								"aria-label": "Back",
								className: "p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] disabled:opacity-35 hover:border-[#77DDF7]/60",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-4 h-4" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void goForwardBrowserTab(),
								disabled: !activeTab || activeTab.historyIndex >= activeTab.history.length - 1,
								"aria-label": "Forward",
								className: "p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] disabled:opacity-35 hover:border-[#77DDF7]/60",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, { className: "w-4 h-4" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void reloadBrowserTab(),
								"aria-label": "Reload",
								className: "p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] hover:border-[#77DDF7]/60",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCw, { className: `w-4 h-4 ${activeTab?.loading ? "animate-spin text-[#77DDF7]" : ""}` })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void openBrowserUrl(browserSettings.homeUrl),
								"aria-label": "Home",
								title: `Home (${browserSettings.homeUrl})`,
								className: "p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] hover:border-[#77DDF7]/60",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(House, { className: "w-4 h-4" })
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: (e) => void handleNavigateSubmit(e),
						className: "flex-1 min-w-[200px] flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative flex-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#8E9BB2]" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									ref: omnibarRef,
									type: "text",
									value: omnibar,
									onChange: (e) => setOmnibar(e.target.value),
									placeholder: "Search the web or enter a URL (e.g. wikipedia.org or 'latest AI breakthroughs')...",
									className: "w-full pl-9 pr-9 py-2 rounded-lg text-xs sm:text-sm bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#7E8BA6] focus:outline-none focus:border-[#77DDF7]"
								}),
								currentUrl && !currentUrl.startsWith("faiza://") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void handleToggleBookmark(),
									"aria-label": activeBookmark ? "Remove bookmark" : "Bookmark page",
									title: activeBookmark ? "Bookmarked" : "Bookmark this page",
									className: "absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-white/10",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, { className: `w-4 h-4 ${activeBookmark ? "text-amber-400 fill-amber-400" : "text-slate-400 dark:text-[#8E9BB2]"}` })
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "submit",
							disabled: activeTab?.loading,
							className: "px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7] whitespace-nowrap shrink-0",
							children: "Go"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 shrink-0 overflow-x-auto",
						children: [
							activeTab?.pageData && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center rounded-lg border border-slate-200 dark:border-white/10 p-0.5 bg-slate-100 dark:bg-[#070911]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setBrowserTabViewMode(activeTab.id, "reader"),
									className: `inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap ${activeTab.viewMode === "reader" ? "bg-white dark:bg-[#17112A] text-slate-900 dark:text-[#77DDF7]" : "text-slate-500 dark:text-[#8E9BB2]"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookOpen, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Reader" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setBrowserTabViewMode(activeTab.id, "live"),
									className: `inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap ${activeTab.viewMode === "live" ? "bg-white dark:bg-[#17112A] text-slate-900 dark:text-[#77DDF7]" : "text-slate-500 dark:text-[#8E9BB2]"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Live" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setDrawer((d) => d === "BOOKMARKS" ? "NONE" : "BOOKMARKS"),
								className: `inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${drawer === "BOOKMARKS" ? "border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]" : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "hidden sm:inline",
									children: "Bookmarks"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setDrawer((d) => d === "HISTORY" ? "NONE" : "HISTORY"),
								className: `inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${drawer === "HISTORY" ? "border-[#77DDF7] bg-[#77DDF7]/15 text-[#77DDF7]" : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "hidden sm:inline",
									children: "History"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setDrawer((d) => d === "SETTINGS" ? "NONE" : "SETTINGS"),
								"aria-label": "Browser Settings",
								className: `p-1.5 rounded-lg border text-xs ${drawer === "SETTINGS" ? "border-[#77DDF7] bg-[#77DDF7]/15 text-[#77DDF7]" : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]"}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "w-4 h-4" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setAiPanelOpen((v) => !v),
								className: `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${aiPanelOpen ? "border-[#77DDF7]/60 bg-[#17112A] text-[#77DDF7]" : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "FAIZA AI" })]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 flex min-h-0 overflow-hidden relative",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						ref: viewportRef,
						className: "flex-1 min-w-0 overflow-y-auto p-4 sm:p-6",
						children: [
							activeTab?.loading && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "max-w-4xl mx-auto py-16 flex flex-col items-center gap-3 text-center",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-8 h-8 text-[#77DDF7] animate-spin" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-700 dark:text-[#DCE6FA]",
										children: "Loading content via FAIZA Secure Browser Engine..."
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-xs text-slate-500 dark:text-[#8E9BB2] break-all",
										children: activeTab.url || activeTab.searchQuery
									})
								]
							}),
							!activeTab?.loading && activeTab?.error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "max-w-2xl mx-auto my-8 p-6 rounded-xl border border-rose-500/35 bg-rose-500/5 space-y-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 text-rose-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-base font-semibold text-rose-700 dark:text-rose-300",
											children: "Unable to Load Resource"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs sm:text-sm text-slate-700 dark:text-[#DCE6FA]",
											children: activeTab.error
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap gap-2",
									children: [activeTab.url && !activeTab.url.startsWith("faiza://") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void reloadBrowserTab(),
										className: "px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45",
										children: "Retry URL"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void searchInBrowser(activeTab.searchQuery || activeTab.url),
										className: "px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/15",
										children: "Search Web Instead"
									})]
								})]
							}),
							!activeTab?.loading && !activeTab?.error && !activeTab?.pageData && !activeTab?.searchData && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "max-w-4xl mx-auto py-6 space-y-8",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
												className: "font-display text-2xl sm:text-3xl font-semibold tracking-tight",
												children: "FAIZA Inbuilt AI Browser"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm text-slate-500 dark:text-[#8E9BB2]",
												children: "Real Google Search grounding via Gemini, SSRF-guarded webpage reading, multi-tab comparison, and grounded Q&A."
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
											onSubmit: (e) => void handleNavigateSubmit(e),
											className: "flex flex-col sm:flex-row gap-2.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: omnibar,
												onChange: (e) => setOmnibar(e.target.value),
												placeholder: "Ask the web anything or paste an https:// URL...",
												className: "flex-1 px-4 py-3 rounded-xl text-sm bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "submit",
												className: "px-5 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] whitespace-nowrap",
												children: "Search or Open"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]",
												children: "Quick Destinations"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5",
												children: STARTER_LINKS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => void openBrowserUrl(item.url),
													className: "p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] hover:border-[#77DDF7]/60 text-left transition-colors",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs font-semibold truncate",
														children: item.title
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate mt-0.5",
														children: item.url.replace(/^https?:\/\//, "")
													})]
												}, item.url))
											})]
										})
									]
								}), (browserBookmarks.length > 0 || recentSearchEntries.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]",
											children: "Saved Bookmarks"
										}), browserBookmarks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-400",
											children: "No bookmarks saved yet."
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "space-y-1.5",
											children: browserBookmarks.slice(0, 6).map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void openBrowserUrl(b.url),
												className: "w-full p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-left flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-medium truncate",
													children: b.title
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] text-[#77DDF7] shrink-0",
													children: "Open"
												})]
											}, b.id))
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]",
											children: "Recent Searches"
										}), recentSearchEntries.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-400",
											children: "No recent searches yet."
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "space-y-1.5",
											children: recentSearchEntries.slice(0, 6).map((h) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void searchInBrowser(h.query || h.title),
												className: "w-full p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-left flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs truncate",
													children: h.query || h.title
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] text-slate-400 tabular-nums shrink-0",
													children: new Date(h.visitedAt).toLocaleDateString()
												})]
											}, h.id))
										})]
									})]
								})]
							}),
							!activeTab?.loading && !activeTab?.error && activeTab?.viewMode === "search" && activeTab.searchData && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "max-w-4xl mx-auto space-y-5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-5 rounded-xl border border-[#77DDF7]/30 bg-white dark:bg-[#0B1020] space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "font-mono text-[11px] text-[#77DDF7]",
											children: [activeTab.searchData.provider, " · REAL WEB GROUNDING"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-lg font-semibold mt-0.5",
											children: activeTab.searchData.query
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void speakText(activeTab.searchData?.answerSummary || ""),
											className: "px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]",
											children: "Read Answer Aloud"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "prose prose-sm dark:prose-invert max-w-none leading-relaxed",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Markdown, {
											remarkPlugins: [remarkGfm],
											children: activeTab.searchData.answerSummary || "No summary returned."
										})
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
										className: "font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]",
										children: [
											"Verified Web Sources (",
											activeTab.searchData.results.length,
											")"
										]
									}), activeTab.searchData.results.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "No direct source URLs were returned for this query. Try opening a site URL directly or refining your query."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 gap-2.5",
										children: activeTab.searchData.results.map((r, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] hover:border-[#77DDF7]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 space-y-1",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "font-mono text-[11px] text-[#77DDF7] truncate",
														children: [
															idx + 1,
															". ",
															r.sourceDomain
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-sm font-semibold truncate",
														children: r.title
													}),
													r.snippet && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs text-slate-600 dark:text-[#CBD5EA] line-clamp-2",
														children: r.snippet
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate",
														children: r.url
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2 shrink-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void openBrowserUrl(r.url),
													className: "px-3 py-1.5 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7]",
													children: "Open Here"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void openBrowserUrl(r.url, {
														openInNewTab: true,
														title: r.title
													}),
													className: "px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]",
													children: "New Tab"
												})]
											})]
										}, `${r.url}-${idx}`))
									})]
								})]
							}),
							!activeTab?.loading && !activeTab?.error && activeTab?.viewMode === "reader" && activeTab.pageData && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: "max-w-4xl mx-auto space-y-5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center justify-between gap-2 text-xs",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 font-mono text-[#77DDF7]",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 shrink-0" }),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: activeTab.pageData.domain }),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "tabular-nums",
															children: ["HTTP ", activeTab.pageData.statusCode]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: activeTab.pageData.contentType })
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
													href: activeTab.pageData.finalUrl,
													target: "_blank",
													rel: "noreferrer",
													className: "inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] hover:text-[#77DDF7]",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open Original" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3 h-3" })]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
												className: "font-display text-xl sm:text-2xl font-semibold leading-snug",
												children: activeTab.pageData.title
											}),
											activeTab.pageData.description && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm text-slate-600 dark:text-[#B4C0D9]",
												children: activeTab.pageData.description
											}),
											!activeTab.pageData.iframeAllowed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-[11px] font-mono text-amber-400",
												children: [
													"Note: ",
													activeTab.pageData.domain,
													" restricts iframe embedding via X-Frame-Options/CSP. Showing extracted Reader content."
												]
											})
										]
									}),
									activeTab.pageData.headings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]",
											children: "Page Structure"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs",
											children: activeTab.pageData.headings.slice(0, 10).map((h, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "truncate text-slate-700 dark:text-[#CBD5EA]",
												children: ["• ", h]
											}, i))
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-sm leading-7 whitespace-pre-wrap text-slate-800 dark:text-[#DCE6FA]",
											children: activeTab.pageData.textContent
										})
									}),
									activeTab.pageData.links.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2] flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												"Extracted Links (",
												activeTab.pageData.links.length,
												")"
											] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
											children: activeTab.pageData.links.slice(0, 16).map((lnk, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void openBrowserUrl(lnk.href),
												className: "p-2.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-left transition-colors",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-medium truncate",
													children: lnk.text
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] truncate mt-0.5",
													children: lnk.href
												})]
											}, `${lnk.href}-${idx}`))
										})]
									})
								]
							}),
							!activeTab?.loading && !activeTab?.error && activeTab?.viewMode === "live" && activeTab.pageData && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full min-h-[460px] flex flex-col gap-3",
								children: activeTab.pageData.iframeAllowed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("iframe", {
									title: activeTab.pageData.title,
									src: activeTab.pageData.finalUrl,
									sandbox: "allow-scripts allow-same-origin allow-forms allow-popups",
									className: "w-full flex-1 min-h-[520px] rounded-xl border border-slate-200 dark:border-white/15 bg-white"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "max-w-xl mx-auto my-8 p-6 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "font-display text-base font-semibold text-amber-300",
											children: "Live Frame Embedding Blocked by Website"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs sm:text-sm text-slate-700 dark:text-[#DCE6FA]",
											children: [activeTab.pageData.domain, " sent an X-Frame-Options or CSP frame-ancestors policy prohibiting embedding. Use Reader View for full extracted text & FAIZA AI tools, or open directly in a separate browser tab."]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setBrowserTabViewMode(activeTab.id, "reader"),
												className: "px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/50",
												children: "Switch to Reader View"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
												href: activeTab.pageData.finalUrl,
												target: "_blank",
												rel: "noreferrer",
												className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/15",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open External" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" })]
											})]
										})
									]
								})
							})
						]
					}),
					aiPanelOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
						className: "w-full md:w-[340px] lg:w-[370px] shrink-0 border-l border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col min-h-0 max-md:absolute max-md:inset-0 max-md:z-20",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-display text-sm font-semibold",
										children: "FAIZA Page Intelligence"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setAiPanelOpen(false),
									"aria-label": "Close AI side panel",
									className: "p-1 rounded hover:bg-white/10 text-slate-400",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 border-b border-slate-200 dark:border-white/10 space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-1.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: aiBusy || !activeTab?.pageData,
											onClick: () => void runAiOnCurrentPage("summarize"),
											className: "px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-xs font-medium text-left disabled:opacity-45",
											children: "Summarize Page"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: aiBusy || !activeTab?.pageData,
											onClick: () => void runAiOnCurrentPage("extract"),
											className: "px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-xs font-medium text-left disabled:opacity-45",
											children: "Key Facts & Links"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: aiBusy || !activeTab?.pageData,
											onClick: () => void runAiOnCurrentPage("explain"),
											className: "px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/60 text-xs font-medium text-left disabled:opacity-45",
											children: "Explain Simply"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: aiBusy || loadedPageTabs.length < 2,
											onClick: () => void handleCompareOpenTabs(),
											className: "inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/60 text-xs font-medium text-left disabled:opacity-45",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Columns2, { className: "w-3.5 h-3.5 text-[#B78CFF] shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "truncate",
												children: [
													"Compare (",
													loadedPageTabs.length,
													")"
												]
											})]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: translateLang,
										onChange: (e) => setTranslateLang(e.target.value),
										className: "px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Bangla",
												children: "Bangla"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "English",
												children: "English"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Hindi",
												children: "Hindi"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "Arabic",
												children: "Arabic"
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: aiBusy || !activeTab?.pageData,
										onClick: () => void runAiOnCurrentPage("translate"),
										className: "flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-xs font-medium disabled:opacity-45",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Languages, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Translate Page" })]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 overflow-y-auto p-3.5 space-y-3",
								children: [
									aiBusy && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 text-xs text-[#77DDF7]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Analyzing content with Gemini..." })]
									}),
									aiError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300",
										children: aiError
									}),
									aiAnswer ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-[11px] font-mono text-[#77DDF7]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: aiActionLabel || "ANALYSIS" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => void speakText(aiAnswer),
												className: "hover:underline",
												children: "Speak"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "prose prose-xs dark:prose-invert max-w-none leading-relaxed",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Markdown, {
												remarkPlugins: [remarkGfm],
												children: aiAnswer
											})
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2] leading-relaxed",
										children: "Open any webpage or run a web search, then ask FAIZA to summarize, translate, extract facts, or compare multiple tabs."
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: (e) => {
									e.preventDefault();
									if (aiQuestion.trim()) runAiOnCurrentPage("qa");
								},
								className: "p-3 border-t border-slate-200 dark:border-white/10 flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: aiQuestion,
									onChange: (e) => setAiQuestion(e.target.value),
									placeholder: "Ask about this page...",
									className: "flex-1 px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: aiBusy || !aiQuestion.trim() || !activeTab?.pageData,
									"aria-label": "Ask page question",
									className: "p-2 rounded-lg bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45 disabled:opacity-40",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquare, { className: "w-4 h-4" })
								})]
							})
						]
					}),
					drawer !== "NONE" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
						className: "absolute right-0 top-0 bottom-0 w-full sm:w-[340px] z-30 border-l border-slate-200 dark:border-white/15 bg-white dark:bg-[#0C1220] shadow-2xl flex flex-col",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-display text-sm font-semibold",
								children: drawer === "BOOKMARKS" ? "Bookmarks" : drawer === "HISTORY" ? "Browser & Search History" : "Browser Settings"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setDrawer("NONE"),
								"aria-label": "Close drawer",
								className: "p-1 rounded hover:bg-white/10",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex-1 overflow-y-auto p-3.5 space-y-3",
							children: [
								drawer === "BOOKMARKS" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: browserBookmarks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500",
									children: "Click the Star icon in the address bar on any webpage to save a bookmark."
								}) : browserBookmarks.map((b) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											openBrowserUrl(b.url);
											setDrawer("NONE");
										},
										className: "min-w-0 flex-1 text-left",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-medium truncate",
											children: b.title
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-slate-500 truncate",
											children: b.url
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void apiClient.deleteBrowserBookmark(b.id).then(() => refreshBrowserLibrary()),
										"aria-label": "Delete bookmark",
										className: "p-1.5 text-slate-400 hover:text-rose-400 shrink-0",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
									})]
								}, b.id)) }),
								drawer === "HISTORY" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-[11px] text-slate-500 tabular-nums",
										children: [browserHistory.length, " entries"]
									}), confirmClearHistory ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setConfirmClearHistory(false),
											className: "text-xs text-slate-400",
											children: "Cancel"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void apiClient.clearBrowserHistory().then(() => {
												setConfirmClearHistory(false);
												return refreshBrowserLibrary();
											}),
											className: "text-xs font-semibold text-rose-400",
											children: "Confirm Clear"
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setConfirmClearHistory(true),
										className: "text-xs text-rose-400 hover:underline",
										children: "Clear All"
									})]
								}), browserHistory.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500",
									children: "No browsing or search history yet."
								}) : browserHistory.map((h) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										if (h.entryType === "SEARCH" && h.query) searchInBrowser(h.query);
										else openBrowserUrl(h.url);
										setDrawer("NONE");
									},
									className: "w-full p-2.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 text-left space-y-0.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[10px] text-[#77DDF7]",
												children: h.entryType
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[10px] text-slate-400 tabular-nums flex items-center gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3" }), new Date(h.visitedAt).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit"
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-medium truncate",
											children: h.title
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-slate-500 truncate",
											children: h.url
										})
									]
								}, h.id))] }),
								drawer === "SETTINGS" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: (e) => void handleSaveBrowserSettings(e),
									className: "space-y-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "text-xs font-medium",
												children: "Home Page URL"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: homeUrlDraft,
												onChange: (e) => setHomeUrlDraft(e.target.value),
												className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-medium",
												children: "Default to Reader View"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500",
												children: "Recommended for clean reading and X-Frame-Options compatibility."
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => void updateBrowserSettings({ readerModeDefault: !browserSettings.readerModeDefault }),
												className: `px-3 py-1.5 rounded-lg text-xs font-medium border ${browserSettings.readerModeDefault ? "bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/45" : "border-slate-300 dark:border-white/15"}`,
												children: browserSettings.readerModeDefault ? "On" : "Off"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-medium",
												children: "Safe Search Grounding"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-slate-500",
												children: "Apply family-safe filtering hints to web searches."
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => void updateBrowserSettings({ safeSearch: !browserSettings.safeSearch }),
												className: `px-3 py-1.5 rounded-lg text-xs font-medium border ${browserSettings.safeSearch ? "bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/45" : "border-slate-300 dark:border-white/15"}`,
												children: browserSettings.safeSearch ? "On" : "Off"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "submit",
											disabled: savingSettings,
											className: "w-full py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45",
											children: savingSettings ? "Saving..." : "Save Browser Settings"
										})
									]
								})
							]
						})]
					})
				]
			})
		]
	});
};
export { BrowserPage };
