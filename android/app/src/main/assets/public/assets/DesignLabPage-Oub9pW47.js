import { W as __toESM, a as require_jsx_runtime, b as FAIZA_THEME_COLORS, i as useFaiza, t as createLucideIcon, x as getThemeColorMeta, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { t as ArrowLeft } from "./arrow-left-D671-tRZ.js";
import { E as UI_DESIGN_OPTIONS, H as SlidersVertical, V as Smartphone, Wt as Check, _ as MinimalFuturisticLayout, at as Palette, ct as Monitor, g as NeuralCoreLayout, lt as Minimize2, r as SentinelCommandLayout, v as CommandCenterLayout, y as CinematicJarvisLayout } from "./index-BuE_WB2o.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Maximize2 = createLucideIcon("maximize-2", [
	["path", {
		d: "M15 3h6v6",
		key: "1q9fwt"
	}],
	["path", {
		d: "m21 3-7 7",
		key: "1l2asr"
	}],
	["path", {
		d: "m3 21 7-7",
		key: "tjx5ai"
	}],
	["path", {
		d: "M9 21H3v-6",
		key: "wtvkvv"
	}]
]);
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
	const activeThemeMeta = getThemeColorMeta(preferences.accentColor);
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
		className: "flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8",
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
									className: "font-mono text-[11px] tracking-[0.18em] text-[#77DDF7]",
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
							className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewportMode === "desktop" ? "bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/40" : "text-slate-500 dark:text-[#8E9BB2]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Desktop View" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setViewportMode("mobile"),
							className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewportMode === "mobile" ? "bg-[#17112A] text-[#B78CFF] border border-[#B78CFF]/40" : "text-slate-500 dark:text-[#8E9BB2]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mobile View" })]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0C1220] p-4 sm:p-5 space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-0.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Palette, {
									className: "w-4 h-4",
									style: { color: activeThemeMeta.primaryHex }
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#EAF0FA]",
									children: "10 UI Theme Colors"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
								children: "Select any color atmosphere to restyle FAIZA’s Core Orb, HUD highlights, navigation accents, and voice dock live."
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-2 shrink-0",
							children: ["dark", "light"].map((mode) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void updatePreferences({ theme: mode }),
								className: `px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors whitespace-nowrap shrink-0 ${preferences.theme === mode ? "bg-slate-900 text-white dark:bg-white dark:text-[#070911] border-transparent" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
								children: [mode, " Canvas"]
							}, mode))
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 sm:grid-cols-5 gap-2.5",
						children: FAIZA_THEME_COLORS.map((themeItem) => {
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
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
					children: UI_DESIGN_OPTIONS.map((opt) => {
						const isActive = (preferences.uiDesign || "sentinel") === opt.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							className: `rounded-2xl border bg-slate-50/70 dark:bg-[#0C1220] overflow-hidden flex flex-col transition-colors ${isActive ? "border-[#77DDF7] ring-1 ring-[#77DDF7]/30" : "border-slate-200 dark:border-white/10"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative h-72 sm:h-80 bg-[#05070D] border-b border-slate-200 dark:border-white/10 flex items-center justify-center p-3 overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `h-full flex flex-col rounded-xl overflow-hidden border border-white/15 shadow-2xl transition-all duration-300 ${viewportMode === "mobile" ? "w-56" : "w-full"}`,
									children: renderDesignPreview(opt.id, true)
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setFullscreenDesign(opt),
									className: "absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#070911]/85 text-[#EAF0FA] border border-white/15 hover:border-[#77DDF7] backdrop-blur-sm transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "w-3 h-3 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Fullscreen Preview" })]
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
												className: "font-mono text-[11px] text-[#77DDF7] inline-flex items-center gap-1",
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
											className: `flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${isActive ? "bg-[#77DDF7] text-[#070911]" : "bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/45 hover:border-[#77DDF7]"}`,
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
