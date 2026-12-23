import { c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { t as ArrowLeft } from "./arrow-left-Dv1ouJco.js";
import { A as UI_DESIGN_OPTIONS, Dt as Maximize2, J as Smartphone, X as SlidersVertical, Z as Shuffle, a as SentinelCommandLayout, bt as Monitor, d as CommandCenterLayout, dn as Check, f as CinematicJarvisLayout, gt as Palette, l as NeuralCoreLayout, q as Sparkles, u as MinimalFuturisticLayout, xt as Minimize2 } from "./index-DypMjaRc.js";
import { dt as THEME_COLOR_CATEGORIES, ft as THEME_MOOD_PRESETS, mt as getThemeColorMeta, pt as getRandomThemeColor, r as useFaiza, ut as FAIZA_THEME_COLORS } from "./FaizaContext-CnRDdlk4.js";
// src/pages/DesignLab/DesignLabPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var renderDesignPreview = (id, compact = true) => {
	switch (id) {
		case "minimal": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MinimalFuturisticLayout, { compactPreview: compact });
		case "neural": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NeuralCoreLayout, { compactPreview: compact });
		case "command": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CommandCenterLayout, { compactPreview: compact });
		case "sentinel": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SentinelCommandLayout, { compactPreview: compact });
		default: return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CinematicJarvisLayout, { compactPreview: compact });
	}
};
var DesignLabPage = () => {
	const { preferences, updatePreferences, setActivePage } = useFaiza();
	const [viewportMode, setViewportMode] = (0, import_react.useState)("desktop");
	const [fullscreenDesign, setFullscreenDesign] = (0, import_react.useState)(null);
	const [savingId, setSavingId] = (0, import_react.useState)(null);
	const [savingThemeId, setSavingThemeId] = (0, import_react.useState)(null);
	const [selectedCategory, setSelectedCategory] = (0, import_react.useState)("all");
	const activeThemeMeta = getThemeColorMeta(preferences.accentColor);
	const visibleThemes = selectedCategory === "all" ? FAIZA_THEME_COLORS : FAIZA_THEME_COLORS.filter((t) => t.category === selectedCategory);
	const handleSelectDesign = async (design) => {
		setSavingId(design.id);
		try {
			await updatePreferences({ uiDesign: design.id });
			setFullscreenDesign(null);
			setActivePage("hud");
		} finally {
			setSavingId(null);
		}
	};
	const handleSelectThemeColor = async (colorId) => {
		setSavingThemeId(colorId);
		try {
			await updatePreferences({ accentColor: colorId });
		} finally {
			setSavingThemeId(null);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 min-h-0 faiza-mobile-scroll bg-white dark:bg-[#070911] p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-6xl mx-auto space-y-6",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setActivePage("hud"),
									className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Back" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[11px] tracking-[0.18em]",
									style: { color: "var(--faiza-accent-text)" },
									children: "UI DESIGN LAB · LIVE INTERCHANGEABLE WORKSPACES"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]",
								children: "Choose FAIZA’s Interface Architecture"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm text-slate-500 dark:text-[#8E9BB2]",
								children: "Preview all 5 live JARVIS interfaces in desktop or mobile view, inspect fullscreen, and switch your active UI anytime."
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 self-start",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setViewportMode("desktop"),
							style: viewportMode === "desktop" ? {
								backgroundColor: "var(--faiza-accent-soft)",
								borderColor: "var(--faiza-accent)",
								color: "var(--faiza-accent-text)"
							} : void 0,
							className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${viewportMode === "desktop" ? "" : "border-transparent text-slate-500 dark:text-[#8E9BB2]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Desktop View" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setViewportMode("mobile"),
							style: viewportMode === "mobile" ? {
								backgroundColor: "var(--faiza-accent-soft)",
								borderColor: "var(--faiza-accent)",
								color: "var(--faiza-accent-text)"
							} : void 0,
							className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${viewportMode === "mobile" ? "" : "border-transparent text-slate-500 dark:text-[#8E9BB2]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mobile View" })]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0C1220] p-4 sm:p-5 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-0.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Palette, {
										className: "w-4 h-4",
										style: { color: activeThemeMeta.primaryHex }
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#EAF0FA]",
										children: [FAIZA_THEME_COLORS.length, " UI Theme Colors"]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: "Select any color atmosphere or one-tap mood preset to restyle FAIZA’s Core Orb, HUD highlights, and controls live."
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2 shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										const next = getRandomThemeColor(preferences.accentColor);
										handleSelectThemeColor(next.id);
									},
									className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0",
									style: {
										background: `linear-gradient(135deg, ${activeThemeMeta.secondaryHex}, ${activeThemeMeta.primaryHex})`,
										color: activeThemeMeta.contrastText,
										boxShadow: `0 4px 14px ${activeThemeMeta.glowRgba}`
									},
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shuffle, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Shuffle" })]
								}), ["dark", "light"].map((mode) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void updatePreferences({ theme: mode }),
									className: `px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors whitespace-nowrap shrink-0 ${preferences.theme === mode ? "bg-slate-900 text-white dark:bg-white dark:text-[#070911] border-transparent" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
									children: [mode, " Canvas"]
								}, mode))]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, {
									className: "w-3.5 h-3.5",
									style: { color: "var(--faiza-accent-text)" }
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]",
									children: "One-Tap Mood Presets"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2",
								children: THEME_MOOD_PRESETS.map((preset) => {
									const presetMeta = getThemeColorMeta(preset.accentColor);
									const isActivePreset = preferences.accentColor === preset.accentColor && (preferences.theme !== "light" ? "dark" : "light") === preset.theme;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void updatePreferences({
											accentColor: preset.accentColor,
											theme: preset.theme
										}),
										className: `p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${isActivePreset ? "bg-slate-900 text-white dark:bg-[#131A2F] border-transparent" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25"}`,
										style: isActivePreset ? {
											borderColor: presetMeta.primaryHex,
											boxShadow: `0 0 16px ${presetMeta.softRgba}`
										} : void 0,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-4 h-4 rounded-full shrink-0 border border-white/25",
											style: { background: `linear-gradient(135deg, ${presetMeta.primaryHex}, ${presetMeta.secondaryHex})` }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-semibold truncate",
												children: preset.label
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[10px] opacity-70 capitalize truncate",
												children: preset.theme
											})]
										})]
									}, preset.id);
								})
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5",
							children: THEME_COLOR_CATEGORIES.map((cat) => {
								const active = selectedCategory === cat.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSelectedCategory(cat.id),
									className: `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${active ? "border-transparent" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white"}`,
									style: active ? {
										background: `linear-gradient(135deg, ${activeThemeMeta.secondaryHex}, ${activeThemeMeta.primaryHex})`,
										color: activeThemeMeta.contrastText
									} : void 0,
									children: cat.label
								}, cat.id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5",
							children: visibleThemes.map((themeItem) => {
								const isSelected = preferences.accentColor === themeItem.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: savingThemeId === themeItem.id,
									onClick: () => void handleSelectThemeColor(themeItem.id),
									style: isSelected ? {
										borderColor: themeItem.primaryHex,
										boxShadow: `0 0 20px ${themeItem.glowRgba}`
									} : void 0,
									className: `group p-3 rounded-xl border text-left transition-all flex flex-col gap-2 ${isSelected ? "bg-slate-900 text-white dark:bg-[#131A2F]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-7 h-7 rounded-lg border border-white/20 shrink-0",
											style: { background: `linear-gradient(135deg, ${themeItem.primaryHex} 0%, ${themeItem.secondaryHex} 100%)` }
										}), isSelected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "inline-flex items-center justify-center w-5 h-5 rounded-full",
											style: {
												backgroundColor: themeItem.primaryHex,
												color: themeItem.contrastText
											},
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" })
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-semibold truncate",
											children: themeItem.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] opacity-70 truncate",
											children: themeItem.tagline
										})]
									})]
								}, themeItem.id);
							})
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
					children: UI_DESIGN_OPTIONS.map((opt) => {
						const isActive = (preferences.uiDesign || "sentinel") === opt.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							style: isActive ? {
								borderColor: activeThemeMeta.primaryHex,
								boxShadow: `0 0 24px ${activeThemeMeta.softRgba}`
							} : void 0,
							className: `rounded-2xl border bg-slate-50/70 dark:bg-[#0C1220] overflow-hidden flex flex-col transition-colors ${isActive ? "" : "border-slate-200 dark:border-white/10"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative h-72 sm:h-80 bg-[#05070D] border-b border-slate-200 dark:border-white/10 flex items-center justify-center p-3 overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `h-full flex flex-col rounded-xl overflow-hidden border border-white/15 shadow-2xl transition-all duration-300 ${viewportMode === "mobile" ? "w-56" : "w-full"}`,
									children: renderDesignPreview(opt.id, true)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setFullscreenDesign(opt),
									className: "absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#070911]/85 text-[#EAF0FA] border border-white/15 hover:border-[var(--faiza-accent)] backdrop-blur-sm transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, {
										className: "w-3 h-3",
										style: { color: activeThemeMeta.primaryHex }
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Fullscreen Preview" })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-5 flex-1 flex flex-col justify-between gap-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[11px] tracking-[0.16em]",
												style: { color: opt.accentHex },
												children: [
													opt.optionLabel.toUpperCase(),
													" · ",
													opt.tagline.toUpperCase()
												]
											}), isActive && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[11px] inline-flex items-center gap-1",
												style: { color: "var(--faiza-accent-text)" },
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), "ACTIVE"]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-lg font-semibold text-slate-900 dark:text-[#EAF0FA]",
											children: opt.name
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs sm:text-sm text-slate-600 dark:text-[#8E9BB2] leading-relaxed",
											children: opt.description
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
											className: "pt-1 space-y-1 text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: opt.highlights.map((h) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "w-1.5 h-1.5 rounded-full shrink-0",
													style: { backgroundColor: opt.accentHex }
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: h })]
											}, h))
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-2.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void handleSelectDesign(opt),
											disabled: savingId === opt.id,
											className: `flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all ${isActive ? "faiza-theme-btn hover:opacity-95" : "bg-slate-900 text-white dark:bg-[#141A2E] border border-slate-200 dark:border-white/15 hover:border-[var(--faiza-accent)]"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingId === opt.id ? "Applying..." : isActive ? "Open Active HUD" : "Select Design" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setFullscreenDesign(opt),
											className: "px-3.5 py-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 text-slate-700 dark:text-[#EAF0FA] hover:border-[#77DDF7]/50",
											children: "Preview"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setActivePage("settings"),
											className: "inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersVertical, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Customize" })]
										})
									]
								})]
							})]
						}, opt.id);
					})
				})
			]
		}), fullscreenDesign && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			role: "dialog",
			"aria-modal": "true",
			"aria-label": `Fullscreen preview: ${fullscreenDesign.name}`,
			className: "fixed inset-0 z-50 bg-[#05070D] flex flex-col",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "h-14 shrink-0 border-b border-white/10 bg-[#070911] px-4 sm:px-6 flex items-center justify-between gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3 min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setFullscreenDesign(null),
						className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/15 text-[#EAF0FA] hover:border-[#77DDF7]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minimize2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Exit Preview" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "min-w-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "font-mono text-xs text-[#77DDF7] truncate",
							children: [
								fullscreenDesign.optionLabel.toUpperCase(),
								" · ",
								fullscreenDesign.name
							]
						})
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "hidden sm:inline-flex items-center gap-1 p-1 rounded-lg bg-[#0C1220] border border-white/10",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setViewportMode("desktop"),
							className: `px-2.5 py-1 rounded text-xs ${viewportMode === "desktop" ? "bg-[#17112A] text-[#77DDF7]" : "text-[#8E9BB2]"}`,
							children: "Desktop"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setViewportMode("mobile"),
							className: `px-2.5 py-1 rounded text-xs ${viewportMode === "mobile" ? "bg-[#17112A] text-[#B78CFF]" : "text-[#8E9BB2]"}`,
							children: "Mobile"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => void handleSelectDesign(fullscreenDesign),
						className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#77DDF7] text-[#070911] hover:bg-[#9ae7fb]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Select Design" })]
					})]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: `h-full flex flex-col overflow-hidden rounded-2xl border border-white/15 shadow-2xl transition-all duration-300 ${viewportMode === "mobile" ? "w-full max-w-[390px]" : "w-full"}`,
					children: renderDesignPreview(fullscreenDesign.id, false)
				})
			})]
		})]
	});
};
export { DesignLabPage };
