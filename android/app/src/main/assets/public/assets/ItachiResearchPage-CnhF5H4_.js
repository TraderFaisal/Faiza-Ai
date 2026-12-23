import { c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { r as useFaiza } from "./FaizaContext-CnRDdlk4.js";
import { At as LoaderCircle, Cn as Activity, Ct as MicOff, Dt as Maximize2, F as Volume2, Ft as Keyboard, G as Square, Ht as Globe, N as WifiOff, Ot as Mail, St as Mic, V as Trash2, Vt as HardDrive, Yt as ExternalLink, it as Search, j as X, nn as Compass, rt as Send, tt as Settings } from "./index-DypMjaRc.js";
import { t as Bookmark } from "./bookmark-CuMSD4ZI.js";
import { t as Calendar } from "./calendar-BJtASlGj.js";
import { t as Link2 } from "./link-2-BpfVj1j7.js";
import { t as Wifi } from "./wifi-D6TI5eqU.js";
import { a as loadLocalSavedReports, c as saveLocalReport, d as normalizeItachiResearchSettings, i as loadLocalItachiSettings, l as DEFAULT_ITACHI_RESEARCH_SETTINGS, n as CharacterAppearanceSettings, o as loadPrivateCharacterImage, r as deleteLocalReport, s as saveLocalItachiSettings, t as researchClient, u as getResearchThemePalette } from "./researchClient-BcX1BTd0.js";
import { t as BookmarkCheck } from "./bookmark-check-B_Rav0do.js";
import { n as ChevronLeft, t as ChevronRight } from "./chevron-right-DSuHtRHo.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ImageOff = createLucideIcon("image-off", [
	["line", {
		x1: "2",
		x2: "22",
		y1: "2",
		y2: "22",
		key: "a6p6uj"
	}],
	["path", {
		d: "M10.41 10.41a2 2 0 1 1-2.83-2.83",
		key: "1bzlo9"
	}],
	["line", {
		x1: "13.5",
		x2: "6",
		y1: "13.5",
		y2: "21",
		key: "1q0aeu"
	}],
	["line", {
		x1: "18",
		x2: "21",
		y1: "12",
		y2: "15",
		key: "5mozeu"
	}],
	["path", {
		d: "M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59",
		key: "mmje98"
	}],
	["path", {
		d: "M21 15V5a2 2 0 0 0-2-2H9",
		key: "43el77"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Minus = createLucideIcon("minus", [["path", {
	d: "M5 12h14",
	key: "1ays0h"
}]]);
// src/components/Research/CharacterBackgroundLayer.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CharacterBackgroundLayer = ({ imageUrl, config, className = "" }) => {
	const [isMobile, setIsMobile] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		if (typeof window === "undefined") return;
		const mq = window.matchMedia("(max-width: 767px)");
		const sync = () => setIsMobile(mq.matches);
		sync();
		mq.addEventListener("change", sync);
		return () => mq.removeEventListener("change", sync);
	}, []);
	if (!imageUrl || !config.showCharacter) return null;
	const baseOpacity = Math.min(1, Math.max(0, config.opacity / 100));
	const effectiveOpacity = isMobile && config.autoDimOnMobile ? Math.max(.14, baseOpacity * .62) : baseOpacity;
	const mobileScaleFactor = isMobile ? .82 : 1;
	const effectiveScale = Math.min(180, Math.max(40, config.scale)) / 100 * mobileScaleFactor;
	const blurPx = Math.min(16, Math.max(0, config.blur));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: `pointer-events-none select-none overflow-hidden flex items-end justify-center ${className}`,
		"aria-hidden": "true",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: imageUrl,
			alt: "",
			draggable: false,
			className: "w-full h-full object-contain transition-[opacity,transform,filter] duration-200 ease-out",
			style: {
				opacity: effectiveOpacity,
				transform: `translate3d(${config.posX}%, ${config.posY}%, 0) scale(${effectiveScale})`,
				filter: blurPx > 0 ? `blur(${blurPx}px)` : void 0,
				transformOrigin: "center bottom",
				willChange: "transform, opacity"
			}
		})
	});
};
// src/components/Research/SharinganCore.tsx
var SPECTRUM_SPOKES = 64;
var SharinganCore = ({ theme, active = false, size = "md", animationIntensity = "balanced", reducedMotion = false, showCrosshairFrame = false, showRadialSpectrum = false, audioLevel = 0, className = "" }) => {
	const palette = getResearchThemePalette(theme);
	const dimClass = size === "sm" ? "w-24 h-24" : size === "xl" ? "w-64 h-64 sm:w-80 sm:h-80 lg:w-[340px] lg:h-[340px]" : size === "lg" ? "w-52 h-52 sm:w-64 sm:h-64" : "w-32 h-32 sm:w-36 sm:h-36";
	const speedFactor = animationIntensity === "high" ? .55 : animationIntensity === "low" ? 1.85 : 1;
	const activeBoost = active ? .52 : 1;
	const spinDuration = `${Math.max(3.5, 18 * speedFactor * activeBoost)}s`;
	const revDuration = `${Math.max(5.5, 28 * speedFactor * activeBoost)}s`;
	const pulseDuration = `${Math.max(1.3, 3.6 * speedFactor)}s`;
	const shouldAnimate = !reducedMotion;
	const safeLevel = Math.min(1, Math.max(0, audioLevel));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `relative select-none pointer-events-none flex items-center justify-center ${dimClass} ${className}`,
		style: {
			"--sharingan-speed": spinDuration,
			"--sharingan-rev-speed": revDuration,
			"--sharingan-pulse-speed": pulseDuration
		},
		"aria-hidden": "true",
		children: [
			showCrosshairFrame && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pointer-events-none absolute -inset-6 sm:-inset-10",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute top-0 left-0 w-7 h-7 border-t-[1.5px] border-l-[1.5px] border-white/80" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute top-0 right-0 w-7 h-7 border-t-[1.5px] border-r-[1.5px] border-white/80" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute bottom-0 left-0 w-7 h-7 border-b-[1.5px] border-l-[1.5px] border-white/80" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute bottom-0 right-0 w-7 h-7 border-b-[1.5px] border-r-[1.5px] border-white/80" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:block absolute top-1/2 -left-16 w-16 h-px",
						style: { background: `linear-gradient(90deg, transparent, ${palette.accent})` }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:block absolute top-1/2 -right-16 w-16 h-px",
						style: { background: `linear-gradient(270deg, transparent, ${palette.accent})` }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:block absolute left-1/2 -bottom-10 w-px h-10",
						style: { background: `linear-gradient(180deg, ${palette.accent}, transparent)` }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:block absolute top-1/2 left-0 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
						style: {
							backgroundColor: palette.accent,
							boxShadow: `0 0 8px ${palette.accent}`
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:block absolute top-1/2 right-0 w-1.5 h-1.5 translate-x-1/2 -translate-y-1/2 rounded-full",
						style: {
							backgroundColor: palette.accent,
							boxShadow: `0 0 8px ${palette.accent}`
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hidden sm:block absolute bottom-0 left-1/2 w-1.5 h-1.5 -translate-x-1/2 translate-y-1/2 rounded-full",
						style: {
							backgroundColor: palette.accent,
							boxShadow: `0 0 8px ${palette.accent}`
						}
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `absolute inset-[-12%] rounded-full blur-2xl ${shouldAnimate ? "animate-sharingan-pulse" : ""}`,
				style: {
					background: `radial-gradient(circle, ${palette.accentGlow} 0%, ${palette.accentSoft} 40%, transparent 72%)`,
					opacity: active ? .98 : .72
				}
			}),
			showRadialSpectrum && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
				viewBox: "0 0 260 260",
				className: "absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)]",
				children: Array.from({ length: SPECTRUM_SPOKES }).map((_, idx) => {
					const angle = idx / SPECTRUM_SPOKES * 360;
					const r2 = 84 + (8 + (Math.abs(Math.sin(idx * .72)) * 12 + Math.abs(Math.cos(idx * 1.35)) * 7) * (active ? 1.15 + safeLevel * .85 : .52));
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", {
						x1: "130",
						y1: 46,
						x2: "130",
						y2: 130 - r2,
						stroke: idx % 3 === 0 ? "#FFFFFF" : palette.accent,
						strokeOpacity: idx % 3 === 0 ? .78 : .65,
						strokeWidth: idx % 4 === 0 ? "1.8" : "1.1",
						strokeLinecap: "round",
						transform: `rotate(${angle} 130 130)`
					}, idx);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
				viewBox: "0 0 280 280",
				className: `absolute inset-[-10%] w-[120%] h-[120%] ${shouldAnimate ? "animate-sharingan-spin-rev" : ""}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "140",
						cy: "140",
						r: "130",
						fill: "none",
						stroke: palette.coreRing,
						strokeOpacity: "0.22",
						strokeWidth: "1"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "140",
						cy: "140",
						r: "118",
						fill: "none",
						stroke: palette.coreRing,
						strokeOpacity: "0.55",
						strokeWidth: "1.6",
						strokeDasharray: "68 42 14 28 92 48"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "140",
						cy: "140",
						r: "105",
						fill: "none",
						stroke: palette.accent,
						strokeOpacity: "0.38",
						strokeWidth: "0.9",
						strokeDasharray: "3 5"
					}),
					[
						24,
						148,
						256
					].map((deg) => {
						const rad = (deg - 90) * Math.PI / 180;
						const x = 140 + Math.cos(rad) * 118;
						const y = 140 + Math.sin(rad) * 118;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: x,
							cy: y,
							r: "5.5",
							fill: palette.accent,
							fillOpacity: "0.28"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: x,
							cy: y,
							r: "2.5",
							fill: "#FFFFFF",
							fillOpacity: "0.92"
						})] }, deg);
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
				viewBox: "0 0 240 240",
				className: `absolute inset-0 w-full h-full ${shouldAnimate ? "animate-sharingan-spin" : ""}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "120",
						cy: "120",
						r: "94",
						fill: "none",
						stroke: palette.accent,
						strokeOpacity: "0.6",
						strokeWidth: "2.4",
						strokeDasharray: "44 18 22 18"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "120",
						cy: "120",
						r: "86",
						fill: "none",
						stroke: "#FFFFFF",
						strokeOpacity: "0.28",
						strokeWidth: "0.8",
						strokeDasharray: "2 7"
					}),
					[
						0,
						90,
						180,
						270
					].map((angle) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", {
						x1: "120",
						y1: "14",
						x2: "120",
						y2: "26",
						stroke: palette.accent,
						strokeOpacity: "0.85",
						strokeWidth: "2.2",
						transform: `rotate(${angle} 120 120)`
					}, angle))
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
				viewBox: "0 0 200 200",
				className: `relative w-[64%] h-[64%] ${shouldAnimate ? "animate-sharingan-spin" : ""}`,
				style: { filter: `drop-shadow(0 0 14px ${palette.accent}) drop-shadow(0 0 34px ${palette.accentGlow})` },
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("radialGradient", {
						id: `shIrisCore_${theme}`,
						cx: "46%",
						cy: "42%",
						r: "54%",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
								offset: "0%",
								stopColor: "#FF7A7A",
								stopOpacity: "1"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
								offset: "28%",
								stopColor: palette.accent,
								stopOpacity: "1"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
								offset: "68%",
								stopColor: palette.coreIris,
								stopOpacity: "0.96"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
								offset: "92%",
								stopColor: "#1A0306",
								stopOpacity: "1"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
								offset: "100%",
								stopColor: "#050102",
								stopOpacity: "1"
							})
						]
					}) }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "100",
						cy: "100",
						r: "89",
						fill: "#0A0203",
						stroke: "#FFFFFF",
						strokeOpacity: "0.32",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "100",
						cy: "100",
						r: "82",
						fill: `url(#shIrisCore_${theme})`,
						stroke: palette.accent,
						strokeWidth: "2.4"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "100",
						cy: "100",
						r: "64",
						fill: "none",
						stroke: "#120204",
						strokeOpacity: "0.72",
						strokeWidth: "1.8"
					}),
					[
						0,
						120,
						240
					].map((deg) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
						transform: `rotate(${deg} 100 100)`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
							d: "M100,100 C92,64 114,34 148,26 C126,50 120,74 118,100 Z",
							fill: "#070102",
							stroke: palette.accent,
							strokeOpacity: "0.4",
							strokeWidth: "0.9"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
							d: "M100,32 C108,32 114,38 111,46 C107,40 103,39 97,39 C95,35 97,32 100,32 Z",
							fill: "#070102"
						})]
					}, deg)),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "100",
						cy: "100",
						r: "19",
						fill: palette.accent,
						stroke: "#070102",
						strokeWidth: "4"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "100",
						cy: "100",
						r: "8",
						fill: "#060102"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
						cx: "86",
						cy: "74",
						rx: "18",
						ry: "8",
						fill: "#FFFFFF",
						fillOpacity: "0.22",
						transform: "rotate(-24 86 74)"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						cx: "94",
						cy: "94",
						r: "2.4",
						fill: "#FFFFFF",
						fillOpacity: "0.82"
					})
				]
			})
		]
	});
};
// src/components/Research/ResearchImageGallery.tsx
var ResearchImageGallery = ({ images, topic, theme, loading = false, variant = "overlapping" }) => {
	const palette = getResearchThemePalette(theme);
	const [brokenIds, setBrokenIds] = (0, import_react.useState)(() => /* @__PURE__ */ new Set());
	const [lightboxIdx, setLightboxIdx] = (0, import_react.useState)(null);
	const visibleImages = images.filter((img) => !brokenIds.has(img.id));
	const firstImageId = images[0]?.id || "";
	(0, import_react.useEffect)(() => {
		setBrokenIds(/* @__PURE__ */ new Set());
		setLightboxIdx(null);
	}, [
		topic,
		firstImageId,
		images.length
	]);
	(0, import_react.useEffect)(() => {
		if (lightboxIdx === null) return;
		const onKey = (e) => {
			if (e.key === "Escape") setLightboxIdx(null);
			if (e.key === "ArrowRight") setLightboxIdx((prev) => prev === null || visibleImages.length === 0 ? null : (prev + 1) % visibleImages.length);
			if (e.key === "ArrowLeft") setLightboxIdx((prev) => prev === null || visibleImages.length === 0 ? null : (prev - 1 + visibleImages.length) % visibleImages.length);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [lightboxIdx, visibleImages.length]);
	const markBroken = (id) => {
		setBrokenIds((prev) => {
			const next = new Set(prev);
			next.add(id);
			return next;
		});
	};
	if (loading && visibleImages.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5",
		children: [
			0,
			1,
			2,
			3
		].map((slot) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "h-32 sm:h-40 animate-pulse border",
			style: {
				backgroundColor: palette.surfaceBg,
				borderColor: palette.border
			}
		}, slot))
	});
	if (visibleImages.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "itachi-chamfer-sm border border-dashed px-4 py-4 flex items-center gap-3 text-xs",
		style: {
			borderColor: palette.border,
			color: palette.textMuted,
			backgroundColor: `rgba(${palette.panelBg}, 0.85)`
		},
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImageOff, {
			className: "w-4 h-4 shrink-0",
			style: { color: palette.accent }
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
			"No verified public-license images were found for “",
			topic,
			"” right now."
		] })]
	});
	const activeLightbox = lightboxIdx !== null && visibleImages[lightboxIdx] ? visibleImages[lightboxIdx] : null;
	const displayItems = variant === "overlapping" ? visibleImages.slice(0, 4) : visibleImages;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		variant === "overlapping" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3",
			children: displayItems.map((img, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => setLightboxIdx(idx),
				className: "group relative flex flex-col text-left bg-[#090305] overflow-hidden focus:outline-none focus:ring-1 transition-transform duration-200 hover:-translate-y-0.5",
				style: {
					boxShadow: `0 12px 28px rgba(0,0,0,0.75), 0 0 14px ${palette.accentGlow}`,
					border: `1px solid ${palette.border}`
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "pointer-events-none z-10 absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2",
						style: { borderColor: palette.accent }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "pointer-events-none z-10 absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2",
						style: { borderColor: palette.accent }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "pointer-events-none z-10 absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2",
						style: { borderColor: palette.accent }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "pointer-events-none z-10 absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2",
						style: { borderColor: palette.accent }
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative w-full h-28 sm:h-36 bg-black overflow-hidden",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: img.thumbnailUrl,
								alt: img.title,
								loading: "lazy",
								referrerPolicy: "no-referrer",
								onError: () => markBroken(img.id),
								className: "w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 ring-1 ring-inset ring-white/10 pointer-events-none" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded bg-black/70 text-white",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "w-3 h-3" })
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-2 py-2 bg-gradient-to-b from-[#120407] to-[#080204] flex-1 border-t border-white/10",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] font-medium text-white/92 leading-snug line-clamp-2",
							children: img.title
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mt-0.5 text-[9.5px] leading-tight text-white/55 line-clamp-2",
							children: [
								"Photo: ",
								img.attribution,
								img.license ? `, ${img.license}` : "",
								", ",
								img.provider
							]
						})]
					})
				]
			}, img.id))
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex gap-2.5 overflow-x-auto pb-1 no-scrollbar snap-x snap-mandatory",
			children: displayItems.map((img, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => setLightboxIdx(idx),
				className: "group relative shrink-0 w-44 sm:w-52 h-28 sm:h-32 overflow-hidden border text-left snap-start focus:outline-none focus:ring-2",
				style: {
					borderColor: palette.border,
					backgroundColor: "#0A0608"
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: img.thumbnailUrl,
						alt: img.title,
						loading: "lazy",
						referrerPolicy: "no-referrer",
						onError: () => markBroken(img.id),
						className: "w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "absolute inset-x-0 bottom-0 p-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] font-medium text-white truncate",
							children: img.title
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[10px] text-white/75 truncate",
							children: [img.provider, img.license ? ` · ${img.license}` : ""]
						})]
					})
				]
			}, img.id))
		}),
		visibleImages.length > 4 && variant === "overlapping" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: () => setLightboxIdx(4),
			className: "mt-1.5 text-[10px] font-mono uppercase tracking-[0.08em] opacity-80 hover:opacity-100 underline underline-offset-2",
			style: { color: palette.accent },
			children: [
				"View all ",
				visibleImages.length,
				" photos"
			]
		}),
		activeLightbox && lightboxIdx !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "fixed inset-0 z-[90] bg-black/92 backdrop-blur-md flex items-center justify-center p-4",
			onClick: () => setLightboxIdx(null),
			role: "dialog",
			"aria-modal": "true",
			"aria-label": "Image viewer",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative max-w-4xl w-full rounded-2xl overflow-hidden border shadow-2xl",
				style: {
					borderColor: palette.border,
					backgroundColor: `rgb(${palette.panelBg})`
				},
				onClick: (e) => e.stopPropagation(),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setLightboxIdx(null),
						"aria-label": "Close image viewer",
						className: "absolute top-3 right-3 z-10 p-2 rounded-full bg-black/70 text-white hover:bg-black/90 border border-white/15",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative flex items-center justify-center bg-black min-h-[240px] max-h-[70dvh]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: activeLightbox.url,
							alt: activeLightbox.title,
							referrerPolicy: "no-referrer",
							className: "max-h-[70dvh] w-auto max-w-full object-contain"
						}), visibleImages.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": "Previous image",
							onClick: () => setLightboxIdx((lightboxIdx - 1 + visibleImages.length) % visibleImages.length),
							className: "absolute left-3 p-2 rounded-full bg-black/65 text-white hover:bg-black/90 border border-white/15",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": "Next image",
							onClick: () => setLightboxIdx((lightboxIdx + 1) % visibleImages.length),
							className: "absolute right-3 p-2 rounded-full bg-black/65 text-white hover:bg-black/90 border border-white/15",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, { className: "w-5 h-5" })
						})] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t",
						style: { borderColor: palette.border },
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm font-semibold truncate",
									style: { color: palette.textPrimary },
									children: activeLightbox.title
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-0.5 text-xs line-clamp-2",
									style: { color: palette.textMuted },
									children: activeLightbox.caption
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "mt-1 text-[11px]",
									style: { color: palette.textMuted },
									children: [
										"Source: ",
										activeLightbox.provider,
										" · By ",
										activeLightbox.attribution,
										activeLightbox.license ? ` · ${activeLightbox.license}` : ""
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: /^https?:\/\//i.test(activeLightbox.sourcePageUrl) ? activeLightbox.sourcePageUrl : "#",
							target: "_blank",
							rel: "noopener noreferrer",
							className: "shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border hover:bg-white/10 transition-colors whitespace-nowrap",
							style: {
								borderColor: palette.border,
								color: palette.accent
							},
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open source" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5" })]
						})]
					})
				]
			})
		})
	] });
};
// src/components/Research/ResearchFactCard.tsx
var ResearchFactCard = ({ fact, sources, theme, onSelectSource }) => {
	const palette = getResearchThemePalette(theme);
	const linkedSources = fact.sourceIds.map((id) => ({
		id,
		source: sources.find((s) => s.id === id)
	})).filter((entry) => Boolean(entry.source));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: fact.highlight ? "itachi-glow-panel" : "",
		style: { "--hud-glow": palette.accentGlow },
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "itachi-chamfer-sm p-[1px] transition-all h-full",
			style: { background: fact.highlight ? `linear-gradient(135deg, ${palette.accent}, rgba(255,255,255,0.4) 52%, ${palette.coreIris})` : `linear-gradient(135deg, ${palette.border}, rgba(255,255,255,0.16) 55%, rgba(0,0,0,0.4))` },
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
				className: "itachi-chamfer-sm h-full px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col justify-between",
				style: { background: fact.highlight ? `linear-gradient(125deg, rgba(${palette.panelBg}, 0.96) 0%, ${palette.accentSoft} 100%)` : `rgba(${palette.panelBg}, 0.9)` },
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] font-medium tracking-[0.02em]",
						style: { color: palette.textMuted },
						children: fact.label
					}),
					fact.value && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-base sm:text-[18px] font-bold leading-snug tracking-tight",
						style: { color: fact.highlight ? "#FFFFFF" : palette.textPrimary },
						children: fact.value
					}),
					fact.detail && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-[11px] sm:text-xs leading-relaxed line-clamp-3",
						style: {
							color: palette.textPrimary,
							opacity: .78
						},
						children: fact.detail
					})
				] }), linkedSources.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]",
					children: linkedSources.map(({ source }, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onSelectSource?.(source),
						className: "underline decoration-dotted underline-offset-2 opacity-80 hover:opacity-100 transition-opacity truncate max-w-[160px]",
						style: { color: palette.accent },
						title: source.title,
						children: [
							"[",
							idx + 1,
							"] ",
							source.domain
						]
					}, source.id))
				})]
			})
		})
	});
};
// src/components/Research/ResearchSourceCard.tsx
var ResearchSourceCard = ({ source, index, theme, highlighted = false }) => {
	const palette = getResearchThemePalette(theme);
	const safeHref = /^https?:\/\//i.test(source.url) ? source.url : "#";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
		href: safeHref,
		target: "_blank",
		rel: "noopener noreferrer",
		className: "group block rounded-xl p-3.5 border transition-colors hover:bg-white/[0.04]",
		style: {
			backgroundColor: highlighted ? palette.accentSoft : palette.surfaceBg,
			borderColor: highlighted ? palette.accent : palette.border
		},
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-start justify-between gap-2.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start gap-2.5 min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "font-mono text-[11px] font-semibold mt-0.5 shrink-0",
					style: { color: palette.accent },
					children: [
						"[",
						index + 1,
						"]"
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm font-medium leading-snug line-clamp-2 group-hover:underline",
						style: { color: palette.textPrimary },
						children: source.title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-0.5 flex items-center gap-1.5 text-[11px] truncate",
						style: { color: palette.textMuted },
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-3 h-3 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate",
							children: source.domain
						})]
					})]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, {
				className: "w-3.5 h-3.5 shrink-0 mt-1 opacity-60 group-hover:opacity-100 transition-opacity",
				style: { color: palette.accent }
			})]
		}), source.snippet && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-2 text-xs leading-relaxed line-clamp-2",
			style: {
				color: palette.textPrimary,
				opacity: .78
			},
			children: source.snippet
		})]
	});
};
// src/components/Research/ResearchWindow.tsx
var ResearchWindow = ({ report, theme, panelOpacity, minimized, isSaved, isSpeaking, animationIntensity = "balanced", reducedMotion = false, audioLevel = 0, liveTranscript = "", followUps, followUpLoading, followUpError, onToggleMinimize, onClose, onSaveReport, onSelectRelatedTopic, onAskFollowUp, onSpeakReport, onStopSpeaking }) => {
	const palette = getResearchThemePalette(theme);
	const [activeTab, setActiveTab] = (0, import_react.useState)("overview");
	const [followUpInput, setFollowUpInput] = (0, import_react.useState)("");
	const [highlightedSourceId, setHighlightedSourceId] = (0, import_react.useState)(null);
	const tabs = (0, import_react.useMemo)(() => {
		const items = [{
			id: "overview",
			label: "Overview"
		}];
		if (report.specifications.length > 0) items.push({
			id: "specifications",
			label: "Specifications",
			count: report.specifications.length
		});
		if (report.history.length > 0 || report.importantDates.length > 0) items.push({
			id: "history",
			label: "History",
			count: report.history.length + report.importantDates.length
		});
		items.push({
			id: "findings",
			label: "Key Findings",
			count: report.keyFindings.length
		});
		items.push({
			id: "facts",
			label: "Important Facts",
			count: report.importantFacts.length
		});
		items.push({
			id: "sources",
			label: "Sources",
			count: report.sources.length
		});
		return items;
	}, [report]);
	const safeTab = tabs.some((t) => t.id === activeTab) ? activeTab : "overview";
	const handleJumpToSource = (source) => {
		setHighlightedSourceId(source.id);
		setActiveTab("sources");
	};
	const handleSubmitFollowUp = (e) => {
		e.preventDefault();
		const q = followUpInput.trim();
		if (!q || followUpLoading) return;
		setFollowUpInput("");
		onAskFollowUp(q);
	};
	const buildVoiceText = () => {
		return [`${report.topic}. ${report.summary}`, ...report.highlights.slice(0, 3)].filter(Boolean).join(" ");
	};
	const opacityAlpha = Math.min(.98, Math.max(.45, panelOpacity / 100));
	const overviewCards = (0, import_react.useMemo)(() => {
		const cards = report.statistics.map((stat, idx) => ({
			id: stat.id,
			label: stat.label,
			value: stat.value,
			detail: stat.context,
			highlight: idx === 1,
			sourceIds: stat.sourceIds
		}));
		if (cards.length < 6) for (const spec of report.specifications) {
			if (cards.length >= 6) break;
			cards.push({
				id: `ov_${spec.id}`,
				label: spec.name,
				value: spec.value,
				detail: "",
				highlight: cards.length === 1,
				sourceIds: spec.sourceIds
			});
		}
		if (cards.length < 6) for (const f of report.keyFindings) {
			if (cards.length >= 6) break;
			cards.push({
				id: `ov_${f.id}`,
				label: f.label,
				value: f.value,
				detail: f.detail,
				highlight: Boolean(f.highlight) && cards.length === 1,
				sourceIds: f.sourceIds
			});
		}
		return cards.slice(0, 6);
	}, [report]);
	const latestReply = [...followUps].reverse().find((m) => m.role === "assistant");
	if (minimized) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "itachi-chamfer-sm w-full max-w-md mx-auto p-[1px]",
		style: {
			background: `linear-gradient(135deg, ${palette.accent}, rgba(255,255,255,0.22), ${palette.coreIris})`,
			boxShadow: `0 0 28px ${palette.accentGlow}`
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "itachi-chamfer-sm px-4 py-2.5 flex items-center justify-between gap-3 backdrop-blur-xl",
			style: { backgroundColor: `rgba(${palette.panelBg}, ${Math.max(.88, opacityAlpha)})` },
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[10px] font-mono uppercase tracking-[0.1em]",
					style: { color: palette.accent },
					children: report.category
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm font-semibold truncate text-white",
					children: report.topic
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-1 shrink-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onToggleMinimize,
					"aria-label": "Restore research window",
					className: "p-1.5 text-white/85 hover:bg-white/10 transition-colors",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "w-4 h-4" })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClose,
					"aria-label": "Close research window",
					className: "p-1.5 text-white/75 hover:bg-rose-500/20 hover:text-rose-200 transition-colors",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
				})]
			})]
		})
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "w-full max-w-4xl mx-auto flex flex-col items-center",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full pt-2 sm:pt-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative z-20 px-3 sm:px-6 -mb-5 sm:-mb-6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchImageGallery, {
					images: report.images,
					topic: report.topic,
					theme,
					variant: "overlapping"
				})
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "itachi-glow-strong relative z-10",
				style: { "--hud-glow": palette.accentGlow },
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "itachi-chamfer p-[1.5px]",
					style: { background: `linear-gradient(160deg, ${palette.accent} 0%, rgba(255,255,255,0.42) 32%, ${palette.coreIris} 68%, ${palette.accent} 100%)` },
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						"aria-label": `Research dossier: ${report.topic}`,
						className: "itachi-chamfer backdrop-blur-xl flex flex-col overflow-hidden pt-8 sm:pt-10 max-h-[62dvh] md:max-h-[66dvh]",
						style: { background: `linear-gradient(180deg, rgba(${palette.panelBg}, ${Math.min(.95, opacityAlpha)}) 0%, rgba(10, 2, 4, ${Math.min(.97, opacityAlpha + .04)}) 100%)` },
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
								className: "shrink-0 px-4 sm:px-6 pb-3 flex items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight",
										children: report.topic
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "mt-0.5 text-xs sm:text-[13px] text-white/75 leading-snug",
										children: [report.category, report.summary ? ` · ${report.summary}` : ""]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: onToggleMinimize,
										"aria-label": "Minimize research window",
										className: "p-1.5 text-white/70 hover:text-white hover:bg-white/10 transition-colors",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, { className: "w-4 h-4" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: onClose,
										"aria-label": "Close research window",
										className: "p-1.5 text-white/70 hover:text-rose-200 hover:bg-rose-500/20 transition-colors",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "shrink-0 px-4 sm:px-6 pb-3 overflow-x-auto no-scrollbar",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center gap-1.5",
									role: "tablist",
									"aria-label": "Research sections",
									children: tabs.map((tab) => {
										const active = safeTab === tab.id;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											role: "tab",
											"aria-selected": active,
											onClick: () => setActiveTab(tab.id),
											className: "itachi-chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all border",
											style: active ? {
												color: "#FFFFFF",
												backgroundColor: palette.accentSoft,
												borderColor: palette.accent,
												boxShadow: `0 0 14px ${palette.accentGlow}`
											} : {
												color: "rgba(255,255,255,0.68)",
												backgroundColor: "rgba(0,0,0,0.35)",
												borderColor: "rgba(255,255,255,0.16)"
											},
											children: [tab.label, typeof tab.count === "number" && tab.count > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "ml-1.5 font-mono text-[10px] opacity-75",
												children: tab.count
											})]
										}, tab.id);
									})
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 min-h-0 faiza-mobile-scroll px-4 sm:px-6 pb-4 space-y-3.5",
								children: [
									safeTab === "overview" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-3.5",
										children: [
											overviewCards.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
												children: overviewCards.map((card) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchFactCard, {
													fact: card,
													sources: report.sources,
													theme,
													onSelectSource: handleJumpToSource
												}, card.id))
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "itachi-chamfer-sm border px-4 py-3 space-y-2",
												style: {
													borderColor: "rgba(255,255,255,0.12)",
													backgroundColor: "rgba(0,0,0,0.36)"
												},
												children: report.overview.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((paragraph, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs sm:text-[13px] leading-relaxed text-white/88",
													children: paragraph
												}, idx))
											}),
											report.highlights.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
												children: report.highlights.map((item, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
													className: "itachi-chamfer-sm border px-3 py-2 text-xs text-white/88 flex items-start gap-2",
													style: {
														borderColor: palette.border,
														backgroundColor: palette.accentSoft
													},
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-mono text-[10px] mt-0.5 shrink-0",
														style: { color: palette.accent },
														children: String(idx + 1).padStart(2, "0")
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "leading-relaxed",
														children: item
													})]
												}, idx))
											})
										]
									}),
									safeTab === "specifications" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: report.specifications.map((spec, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchFactCard, {
											fact: {
												id: spec.id,
												label: `${spec.group} · ${spec.name}`,
												value: spec.value,
												detail: "",
												highlight: idx === 1,
												sourceIds: spec.sourceIds
											},
											sources: report.sources,
											theme,
											onSelectSource: handleJumpToSource
										}, spec.id))
									}),
									safeTab === "history" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: [...report.history, ...report.importantDates].map((evt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchFactCard, {
											fact: {
												id: evt.id,
												label: evt.date,
												value: evt.title,
												detail: evt.description,
												highlight: false,
												sourceIds: evt.sourceIds
											},
											sources: report.sources,
											theme,
											onSelectSource: handleJumpToSource
										}, evt.id))
									}),
									safeTab === "findings" && (report.keyFindings.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: report.keyFindings.map((fact) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchFactCard, {
											fact,
											sources: report.sources,
											theme,
											onSelectSource: handleJumpToSource
										}, fact.id))
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs py-6 text-center text-white/55",
										children: "No separate key findings were extracted for this topic."
									})),
									safeTab === "facts" && (report.importantFacts.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: report.importantFacts.map((fact) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchFactCard, {
											fact,
											sources: report.sources,
											theme,
											onSelectSource: handleJumpToSource
										}, fact.id))
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs py-6 text-center text-white/55",
										children: "No additional fact cards were returned for this topic."
									})),
									safeTab === "sources" && (report.sources.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: report.sources.map((src, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchSourceCard, {
											source: src,
											index: idx,
											theme,
											highlighted: highlightedSourceId === src.id
										}, src.id))
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs py-6 text-center text-white/55",
										children: "No external web citation URLs were attached to this response."
									})),
									report.relatedTopics.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5 flex-wrap pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-mono uppercase tracking-[0.08em] text-white/45 mr-1",
											children: "Related:"
										}), report.relatedTopics.map((topic) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => onSelectRelatedTopic(topic),
											className: "itachi-chamfer-sm px-2.5 py-1 text-[11px] border text-white/85 hover:bg-white/10 transition-colors",
											style: {
												borderColor: "rgba(255,255,255,0.16)",
												backgroundColor: "rgba(0,0,0,0.3)"
											},
											children: topic
										}, topic))]
									}),
									followUps.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2 pt-2 border-t border-white/10",
										children: followUps.map((msg) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "itachi-chamfer-sm px-3 py-2 text-xs leading-relaxed border",
											style: {
												borderColor: msg.role === "user" ? "rgba(255,255,255,0.12)" : palette.border,
												backgroundColor: msg.role === "user" ? "rgba(255,255,255,0.04)" : palette.accentSoft,
												color: "#FFFFFF"
											},
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[10px] uppercase tracking-[0.08em] mr-2",
												style: { color: msg.role === "user" ? "rgba(255,255,255,0.5)" : palette.accent },
												children: msg.role === "user" ? "You" : "FAIZA"
											}), msg.content]
										}, msg.id))
									}),
									followUpError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-rose-200 bg-rose-500/15 border border-rose-500/35 px-3 py-2",
										children: followUpError
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/50",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"Sources: ",
											report.sources.length > 0 ? report.sources.slice(0, 3).map((s) => s.domain).join(", ") : report.providerLabel,
											report.sources.length > 3 ? ` +${report.sources.length - 3} more` : ""
										] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [report.images.length, " verified photos"] })]
									})
								]
							})
						]
					})
				})
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative z-20 w-full max-w-4xl -mt-3 sm:-mt-5 flex flex-col md:flex-row items-center justify-center gap-3 md:gap-0 px-2",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "itachi-glow-sm w-full md:flex-1 md:mr-[-18px]",
					style: { "--hud-glow": palette.accentGlow },
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "itachi-chamfer-sm p-[1px]",
						style: { background: `linear-gradient(90deg, ${palette.accent}, rgba(255,255,255,0.28))` },
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: handleSubmitFollowUp,
							className: "itachi-chamfer-sm flex items-center gap-2 px-3 py-2 backdrop-blur-xl md:pr-6",
							style: { backgroundColor: `rgba(${palette.panelBg}, 0.94)` },
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: followUpInput,
								onChange: (e) => setFollowUpInput(e.target.value),
								placeholder: liveTranscript ? liveTranscript : `Ask FAIZA more about ${report.topic}...`,
								className: "flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/50 focus:outline-none"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								disabled: !followUpInput.trim() || followUpLoading,
								"aria-label": "Send follow-up",
								className: "p-1.5 text-white/85 hover:text-white disabled:opacity-35 shrink-0",
								style: { color: palette.accent },
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" })
							})]
						})
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "relative z-30 shrink-0 -my-2 md:my-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SharinganCore, {
						theme,
						active: isSpeaking || followUpLoading,
						size: "md",
						animationIntensity,
						reducedMotion,
						showRadialSpectrum: true,
						audioLevel
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "itachi-glow-sm w-full md:flex-1 md:ml-[-18px]",
					style: { "--hud-glow": palette.accentGlow },
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "itachi-chamfer-sm p-[1px]",
						style: { background: `linear-gradient(270deg, ${palette.accent}, rgba(255,255,255,0.28))` },
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "itachi-chamfer-sm flex items-center justify-between md:justify-end gap-2 px-3 py-1.5 backdrop-blur-xl md:pl-7",
							style: { backgroundColor: `rgba(${palette.panelBg}, 0.94)` },
							children: [latestReply ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hidden lg:inline text-[11px] text-white/70 truncate max-w-[140px]",
								children: latestReply.content
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hidden lg:inline text-[11px] font-mono uppercase tracking-[0.06em] text-white/45",
								children: isSpeaking ? "Speaking" : "Dossier ready"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => isSpeaking ? onStopSpeaking() : onSpeakReport(buildVoiceText()),
									className: "inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border text-white hover:bg-white/10 transition-colors whitespace-nowrap",
									style: { borderColor: palette.border },
									children: [isSpeaking ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-3 h-3 fill-current" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSpeaking ? "Stop" : "Listen" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => onSaveReport(report),
									className: "inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap",
									style: {
										borderColor: isSaved ? palette.accent : palette.border,
										backgroundColor: isSaved ? palette.accentSoft : "transparent",
										color: isSaved ? palette.accent : "#FFFFFF"
									},
									children: [isSaved ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BookmarkCheck, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSaved ? "Saved" : "Save" })]
								})]
							})]
						})
					})
				})
			]
		})]
	});
};
// src/components/Research/ItachiSharinganHUD.tsx
var EXAMPLE_TOPICS = [
	"NVIDIA",
	"RTX 5080",
	"Mr. Bean",
	"Itachi Uchiha"
];
var THEME_CYCLE = [
	"itachi_sharingan",
	"itachi_gold",
	"classic"
];
function useLiveClock() {
	const [now, setNow] = (0, import_react.useState)(() => /* @__PURE__ */ new Date());
	(0, import_react.useEffect)(() => {
		const id = window.setInterval(() => setNow(/* @__PURE__ */ new Date()), 1e3);
		return () => window.clearInterval(id);
	}, []);
	return {
		timeStr: now.toLocaleTimeString([], {
			hour: "numeric",
			minute: "2-digit"
		}),
		dateStr: now.toLocaleDateString([], {
			weekday: "long",
			day: "numeric",
			month: "long"
		}),
		shortDate: now.toLocaleDateString([], {
			weekday: "short",
			day: "numeric",
			month: "short"
		})
	};
}
function useBrowserSystemStats() {
	const [storageRatio, setStorageRatio] = (0, import_react.useState)(0);
	const [storageFreeLabel, setStorageFreeLabel] = (0, import_react.useState)("—");
	const [heapPct, setHeapPct] = (0, import_react.useState)(36);
	const threads = typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 4;
	const deviceMemGb = typeof navigator !== "undefined" && "deviceMemory" in navigator ? Number(navigator.deviceMemory) || null : null;
	(0, import_react.useEffect)(() => {
		let active = true;
		const est = typeof navigator !== "undefined" ? navigator.storage?.estimate : void 0;
		if (est) est.call(navigator.storage).then((res) => {
			if (!active) return;
			const quota = res.quota || 0;
			const usage = res.usage || 0;
			if (quota > 0) {
				setStorageRatio(Math.min(100, Math.max(4, Math.round(usage / quota * 100))));
				const freeGb = (quota - usage) / 1073741824;
				setStorageFreeLabel(freeGb >= 1 ? `${freeGb.toFixed(0)} GB free` : `${Math.round((quota - usage) / 1048576)} MB free`);
			}
		}).catch(() => {});
		const perf = typeof performance !== "undefined" ? performance : null;
		if (perf?.memory && perf.memory.jsHeapSizeLimit > 0) setHeapPct(Math.min(95, Math.max(8, Math.round(perf.memory.usedJSHeapSize / perf.memory.jsHeapSizeLimit * 100))));
		return () => {
			active = false;
		};
	}, []);
	return {
		threads,
		deviceMemGb,
		storageRatio,
		storageFreeLabel,
		heapPct
	};
}
var ChamferPanel = ({ title, meta, palette, onClose, children, className = "" }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
	className: `itachi-glow-panel ${className}`,
	style: { "--hud-glow": palette.accentGlow },
	children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "itachi-chamfer p-[1.2px] h-full",
		style: { background: `linear-gradient(145deg, ${palette.accent} 0%, rgba(255,255,255,0.34) 38%, ${palette.coreIris} 82%, ${palette.accent} 100%)` },
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "itachi-chamfer h-full px-3.5 py-3 backdrop-blur-xl flex flex-col gap-2",
			style: { background: `linear-gradient(170deg, rgba(${palette.panelBg}, 0.92) 0%, rgba(9, 2, 4, 0.88) 100%)` },
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-2 pb-1.5 border-b",
				style: { borderColor: "rgba(255,255,255,0.12)" },
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90 truncate",
					children: title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 shrink-0",
					children: [meta && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-mono text-[10px] text-white/60 whitespace-nowrap",
						children: meta
					}), onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						"aria-label": `Hide ${title}`,
						className: "text-white/55 hover:text-white transition-colors",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3 h-3" })
					})]
				})]
			}), children]
		})
	})
});
var SegmentedBar = ({ valuePct, accent, segments = 24 }) => {
	const filled = Math.round(Math.min(100, Math.max(0, valuePct)) / 100 * segments);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex items-center gap-[2px] h-2 w-full",
		children: Array.from({ length: segments }).map((_, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "flex-1 h-full",
			style: {
				backgroundColor: i < filled ? accent : "rgba(255,255,255,0.1)",
				opacity: i < filled ? .55 + i / segments * .45 : 1
			}
		}, i))
	});
};
var ItachiSharinganHUD = ({ settings, userKey, characterImageUrl, report, isResearching, researchError, savedReports, followUps, followUpLoading, followUpError, telemetry, onRunResearch, onClearReport, onSaveReport, onOpenSavedReport, onDeleteSavedReport, onAskFollowUp, onSpeakText, onStopSpeaking, onToggleMic, onOpenAccountTarget, onChangeSettings, onSaveSettings, onCharacterChanged, onBackHome }) => {
	const palette = getResearchThemePalette(settings.uiTheme);
	const { timeStr, dateStr, shortDate } = useLiveClock();
	const sys = useBrowserSystemStats();
	const inputRef = (0, import_react.useRef)(null);
	const [queryInput, setQueryInput] = (0, import_react.useState)("");
	const [minimized, setMinimized] = (0, import_react.useState)(false);
	const [drawerMode, setDrawerMode] = (0, import_react.useState)("none");
	const [typeModalOpen, setTypeModalOpen] = (0, import_react.useState)(false);
	const [panels, setPanels] = (0, import_react.useState)({
		voice: true,
		cores: true,
		system: true,
		today: true,
		storage: true,
		accounts: true
	});
	const isSaved = Boolean(report && savedReports.some((r) => r.id === report.id));
	const storageBars = (0, import_react.useMemo)(() => [
		{
			label: "RSV",
			title: "Saved",
			value: `${savedReports.length}`,
			pct: Math.min(100, Math.max(14, savedReports.length * 10)),
			tone: "accent"
		},
		{
			label: "CHT",
			title: "Chats",
			value: `${telemetry.conversationsCount}`,
			pct: Math.min(100, Math.max(18, telemetry.conversationsCount * 6)),
			tone: "gold"
		},
		{
			label: "TSK",
			title: "Tasks",
			value: `${telemetry.pendingTasksCount}`,
			pct: Math.min(100, Math.max(14, telemetry.pendingTasksCount * 14)),
			tone: "accent"
		},
		{
			label: "MEM",
			title: "Memory",
			value: `${telemetry.memoriesCount}`,
			pct: Math.min(100, Math.max(16, telemetry.memoriesCount * 8)),
			tone: "accent"
		},
		{
			label: "WEB",
			title: "Quota",
			value: `${sys.storageRatio}%`,
			pct: Math.max(12, sys.storageRatio),
			tone: "accent"
		},
		{
			label: "RAM",
			title: "Heap",
			value: `${sys.heapPct}%`,
			pct: Math.max(14, sys.heapPct),
			tone: "gold"
		}
	], [
		savedReports.length,
		telemetry.conversationsCount,
		telemetry.pendingTasksCount,
		telemetry.memoriesCount,
		sys.storageRatio,
		sys.heapPct
	]);
	const accounts = (0, import_react.useMemo)(() => [
		{
			id: "gmail",
			label: "Gmail",
			status: telemetry.gmailConnected ? "Connected" : "Not set up",
			ok: telemetry.gmailConnected,
			target: "gmail"
		},
		{
			id: "calendar",
			label: "Calendar",
			status: telemetry.gmailConnected ? "Linked" : "Not set up",
			ok: telemetry.gmailConnected,
			target: "settings"
		},
		{
			id: "drive",
			label: "Drive",
			status: telemetry.gmailConnected ? "Linked" : "Not set up",
			ok: telemetry.gmailConnected,
			target: "settings"
		},
		{
			id: "sheets",
			label: "Sheets",
			status: telemetry.gmailConnected ? "Linked" : "Not set up",
			ok: telemetry.gmailConnected,
			target: "settings"
		},
		{
			id: "browser",
			label: "Browser",
			status: "Ready",
			ok: true,
			target: "browser"
		},
		{
			id: "youtube",
			label: "YouTube",
			status: "Ready",
			ok: true,
			target: "tools"
		},
		{
			id: "voice",
			label: "Voice",
			status: telemetry.voiceLabel,
			ok: true,
			target: "settings"
		}
	], [telemetry.gmailConnected, telemetry.voiceLabel]);
	const connectedAccountsCount = accounts.filter((a) => a.ok).length;
	const handleSubmit = (e) => {
		e.preventDefault();
		const q = queryInput.trim();
		if (!q || isResearching) return;
		setMinimized(false);
		setDrawerMode("none");
		setTypeModalOpen(false);
		onRunResearch(q);
	};
	const handleSelectTopic = (topic) => {
		setQueryInput(topic);
		setMinimized(false);
		setDrawerMode("none");
		setTypeModalOpen(false);
		onRunResearch(topic);
	};
	const handleCycleTheme = () => {
		const next = THEME_CYCLE[(THEME_CYCLE.indexOf(settings.uiTheme) + 1) % THEME_CYCLE.length];
		onChangeSettings({ uiTheme: next });
	};
	const togglePanelGroup = (group) => {
		setPanels((prev) => {
			if (group === "system") {
				const next = !(prev.cores && prev.system);
				return {
					...prev,
					cores: next,
					system: next
				};
			}
			return {
				...prev,
				[group]: !prev[group]
			};
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative flex-1 min-h-0 w-full overflow-hidden flex flex-col select-none",
		style: {
			backgroundColor: palette.canvasBg,
			color: palette.textPrimary,
			"--hud-glow": palette.accentGlow
		},
		children: [
			settings.hudEffectsEnabled && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pointer-events-none absolute inset-0 z-0",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "absolute inset-0",
						style: {
							background: `radial-gradient(circle at 50% 50%, ${palette.accentGlow} 0%, rgba(12,2,4,0.6) 44%, ${palette.canvasBg} 85%)`,
							opacity: .72
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "absolute inset-0 opacity-[0.06]",
						style: {
							backgroundImage: `linear-gradient(${palette.accent} 1px, transparent 1px), linear-gradient(90deg, ${palette.accent} 1px, transparent 1px)`,
							backgroundSize: "42px 42px"
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "absolute inset-1.5 sm:inset-2.5 border pointer-events-none",
						style: { borderColor: palette.border },
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-[2px]",
								style: {
									background: `linear-gradient(90deg, transparent, ${palette.accent}, transparent)`,
									boxShadow: `0 0 12px ${palette.accent}`
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-[2px]",
								style: {
									background: `linear-gradient(90deg, transparent, ${palette.accent}, transparent)`,
									boxShadow: `0 0 12px ${palette.accent}`
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "absolute -top-[2px] -left-[2px] w-10 h-10 border-t-[3px] border-l-[3px]",
								style: {
									borderColor: palette.accent,
									boxShadow: `-4px -4px 14px ${palette.accentGlow}`
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "absolute -top-[2px] -right-[2px] w-10 h-10 border-t-[3px] border-r-[3px]",
								style: {
									borderColor: palette.accent,
									boxShadow: `4px -4px 14px ${palette.accentGlow}`
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "absolute -bottom-[2px] -left-[2px] w-10 h-10 border-b-[3px] border-l-[3px]",
								style: {
									borderColor: palette.accent,
									boxShadow: `-4px 4px 14px ${palette.accentGlow}`
								}
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "absolute -bottom-[2px] -right-[2px] w-10 h-10 border-b-[3px] border-r-[3px]",
								style: {
									borderColor: palette.accent,
									boxShadow: `4px 4px 14px ${palette.accentGlow}`
								}
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "hidden sm:flex justify-center absolute top-0.5 inset-x-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "px-4 font-mono text-[10px] font-semibold tracking-[0.28em] text-white/90 itachi-text-glow",
							style: { backgroundColor: palette.canvasBg },
							children: "FAIZA · ITACHI"
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CharacterBackgroundLayer, {
				imageUrl: characterImageUrl,
				config: settings,
				className: "absolute inset-0 z-10"
			}),
			!report && !isResearching && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pointer-events-none absolute inset-0 z-20 flex items-center justify-center",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SharinganCore, {
					theme: settings.uiTheme,
					active: telemetry.micActive || telemetry.isSpeaking,
					size: "xl",
					animationIntensity: settings.animationIntensity,
					reducedMotion: settings.reducedMotion,
					showCrosshairFrame: settings.hudEffectsEnabled,
					audioLevel: telemetry.audioLevel
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-30 flex-1 min-h-0 flex flex-col px-3 sm:px-6 pt-3 sm:pt-4 pb-[max(5.5rem,env(safe-area-inset-bottom))] faiza-mobile-scroll",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
						className: "shrink-0 flex items-start justify-between gap-2 sm:gap-4 mb-3 sm:mb-4 pt-1 sm:pt-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "itachi-glow-sm shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: onToggleMic,
									className: "itachi-chamfer-sm p-[1px] block",
									style: { background: `linear-gradient(135deg, ${telemetry.micActive ? palette.accent : palette.border}, rgba(255,255,255,0.28))` },
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "itachi-chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] font-medium backdrop-blur-md whitespace-nowrap",
										style: {
											backgroundColor: `rgba(${palette.panelBg}, 0.92)`,
											color: telemetry.micActive ? "#FFFFFF" : "rgba(255,255,255,0.85)"
										},
										children: [telemetry.micActive ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
											className: "w-3.5 h-3.5",
											style: { color: palette.accent }
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "w-3.5 h-3.5 text-white/65" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "hidden sm:inline",
											children: telemetry.micActive ? "Microphone open" : "Mic muted"
										})]
									})
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "itachi-glow-panel mx-auto",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "itachi-chamfer-sm p-[1.2px]",
									style: { background: `linear-gradient(160deg, ${palette.accent}, rgba(255,255,255,0.36), ${palette.coreIris})` },
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "itachi-chamfer-sm px-4 sm:px-9 py-1.5 sm:py-2 text-center backdrop-blur-xl",
										style: { backgroundColor: `rgba(${palette.panelBg}, 0.92)` },
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-display text-lg sm:text-3xl font-semibold tracking-tight text-white leading-none tabular-nums itachi-text-glow",
											children: timeStr
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "mt-1 text-[10px] sm:text-xs text-white/75 whitespace-nowrap",
											children: dateStr
										})]
									})
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "itachi-glow-sm shrink-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "itachi-chamfer-sm p-[1px]",
									style: { background: `linear-gradient(135deg, rgba(255,255,255,0.28), ${palette.border})` },
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "itachi-chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] font-medium backdrop-blur-md whitespace-nowrap",
										style: {
											backgroundColor: `rgba(${palette.panelBg}, 0.92)`,
											color: "rgba(255,255,255,0.9)"
										},
										children: [telemetry.coreConnected ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wifi, {
											className: "w-3.5 h-3.5",
											style: { color: palette.accent }
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WifiOff, { className: "w-3.5 h-3.5 text-amber-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "hidden sm:inline",
											children: telemetry.coreConnected ? "Core connected" : "Offline"
										})]
									})
								})
							})
						]
					}),
					isResearching && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "my-auto max-w-md mx-auto w-full itachi-chamfer p-[1px]",
						style: { background: palette.accent },
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "itachi-chamfer p-6 text-center backdrop-blur-xl space-y-3",
							style: { backgroundColor: `rgba(${palette.panelBg}, 0.9)` },
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									className: "w-6 h-6 mx-auto animate-spin",
									style: { color: palette.accent }
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm font-semibold text-white",
									children: "Gathering live web intelligence..."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-white/65",
									children: "Searching grounded web sources and public-license imagery."
								})
							]
						})
					}),
					!isResearching && report && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: minimized ? "mt-auto w-full" : "my-auto w-full",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResearchWindow, {
							report,
							theme: settings.uiTheme,
							panelOpacity: settings.researchPanelOpacity,
							minimized,
							isSaved,
							isSpeaking: telemetry.isSpeaking,
							animationIntensity: settings.animationIntensity,
							reducedMotion: settings.reducedMotion,
							audioLevel: telemetry.audioLevel,
							liveTranscript: telemetry.liveTranscript,
							followUps,
							followUpLoading,
							followUpError,
							onToggleMinimize: () => setMinimized((v) => !v),
							onClose: () => {
								setMinimized(false);
								onClearReport();
							},
							onSaveReport,
							onSelectRelatedTopic: handleSelectTopic,
							onAskFollowUp,
							onSpeakReport: onSpeakText,
							onStopSpeaking
						})
					}),
					!isResearching && !report && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[270px_1fr_270px] xl:grid-cols-[296px_1fr_296px] gap-3 sm:gap-4 items-stretch lg:items-start",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "order-2 lg:order-1 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-3",
								children: [
									panels.voice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ChamferPanel, {
										title: "Voice Assistant",
										palette,
										onClose: () => setPanels((p) => ({
											...p,
											voice: false
										})),
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: onToggleMic,
												"aria-label": telemetry.micActive ? "Stop listening" : "Start listening",
												className: "w-10 h-10 rounded-full flex items-center justify-center border shrink-0 transition-transform hover:scale-105",
												style: {
													borderColor: palette.accent,
													backgroundColor: telemetry.micActive ? palette.accentSoft : "rgba(0,0,0,0.45)",
													boxShadow: telemetry.micActive ? `0 0 18px ${palette.accentGlow}` : void 0
												},
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
													className: "w-4 h-4",
													style: { color: palette.accent }
												})
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "flex-1 min-w-0 flex items-center gap-[3px] h-5",
												children: Array.from({ length: 18 }).map((_, i) => {
													const base = 22 + i * 19 % 58;
													const hPct = telemetry.micActive || telemetry.isSpeaking ? Math.min(100, base + Math.round(telemetry.audioLevel * 45)) : 16;
													return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: `flex-1 rounded-full ${telemetry.micActive || telemetry.isSpeaking ? "animate-sharingan-eq" : ""}`,
														style: {
															height: `${hPct}%`,
															backgroundColor: telemetry.micActive || telemetry.isSpeaking ? palette.accent : "rgba(255,255,255,0.2)",
															"--eq-dur": `${.8 + i % 5 * .16}s`
														}
													}, i);
												})
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-semibold text-white",
												children: telemetry.isSpeaking ? "Speaking" : telemetry.micActive ? "Listening..." : "Ready"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-white/55 truncate",
												children: telemetry.liveTranscript || "Say \"Faiza, research NVIDIA\" or tap Type"
											})]
										})]
									}),
									panels.cores && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ChamferPanel, {
										title: "Processor Cores",
										meta: `${sys.threads} threads`,
										palette,
										onClose: () => setPanels((p) => ({
											...p,
											cores: false
										})),
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative h-24 overflow-hidden flex items-end justify-center pt-4",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "itachi-iso-grid absolute inset-x-4 bottom-0 h-16 opacity-60 pointer-events-none" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "relative z-10 flex items-end justify-center gap-1.5 pb-2",
												children: Array.from({ length: Math.min(8, Math.max(4, sys.threads)) }).map((_, i) => {
													const heightPx = 14 + Math.round((Math.sin(i * 1.15) + 1) * 14 + (telemetry.micActive ? telemetry.audioLevel * 18 : 0));
													return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "w-3.5 sm:w-4 transition-all duration-300 border",
														style: {
															height: `${heightPx}px`,
															borderColor: "rgba(255,255,255,0.6)",
															background: `linear-gradient(180deg, ${palette.accent} 0%, rgba(120,10,20,0.45) 100%)`,
															boxShadow: `0 0 10px ${palette.accentGlow}`
														}
													}, i);
												})
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[10px] text-white/50",
											children: "Browser threads & live audio activity"
										})]
									}),
									panels.system && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChamferPanel, {
										title: "System Status",
										palette,
										onClose: () => setPanels((p) => ({
											...p,
											system: false
										})),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-2.5 text-[11px]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex justify-between text-white/80",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Threads" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono",
															children: [sys.threads, " cores"]
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedBar, {
														valuePct: Math.min(100, sys.threads * 8),
														accent: palette.accent
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex justify-between text-white/80",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Memory" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-mono",
															children: sys.deviceMemGb ? `${sys.deviceMemGb} GB` : `${sys.heapPct}% heap`
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedBar, {
														valuePct: sys.heapPct,
														accent: palette.accent
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex justify-between text-white/80",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Browser Storage" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-mono",
															children: sys.storageFreeLabel
														})]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedBar, {
														valuePct: Math.max(8, sys.storageRatio),
														accent: palette.accent
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between pt-0.5 text-[10px] text-white/60 font-mono",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Saved: ", savedReports.length] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: telemetry.coreConnected ? "Online" : "Offline" })]
												})
											]
										})
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "order-1 lg:order-2 flex flex-col items-center justify-between min-h-[260px] lg:min-h-[430px] py-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "w-full max-w-md mt-auto space-y-2.5 text-center",
									children: [
										researchError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "itachi-chamfer-sm text-xs text-rose-200 bg-rose-500/20 border border-rose-500/40 px-3 py-2",
											children: researchError
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
											onSubmit: handleSubmit,
											className: "flex items-center gap-1.5 backdrop-blur-md",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "relative flex-1 min-w-0 itachi-chamfer-sm p-[1px]",
												style: { background: palette.border },
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "itachi-chamfer-sm flex items-center bg-black/70 px-3 py-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, {
														className: "w-3.5 h-3.5 shrink-0 mr-2",
														style: { color: palette.accent }
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														ref: inputRef,
														type: "text",
														value: queryInput,
														onChange: (e) => setQueryInput(e.target.value),
														placeholder: "Research topic (e.g. RTX 5080, NVIDIA)...",
														className: "w-full bg-transparent text-xs text-white placeholder:text-white/45 focus:outline-none"
													})]
												})
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "submit",
												disabled: !queryInput.trim(),
												className: "itachi-chamfer-sm px-3.5 py-2 text-xs font-semibold text-white border disabled:opacity-40 whitespace-nowrap shrink-0",
												style: {
													borderColor: palette.accent,
													backgroundColor: palette.accent
												},
												children: "Research"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex flex-wrap items-center justify-center gap-1.5",
											children: EXAMPLE_TOPICS.map((topic) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => handleSelectTopic(topic),
												className: "itachi-chamfer-sm px-2.5 py-1 text-[10.5px] border text-white/80 hover:text-white hover:bg-white/10 transition-colors",
												style: {
													borderColor: "rgba(255,255,255,0.16)",
													backgroundColor: "rgba(0,0,0,0.48)"
												},
												children: topic
											}, topic))
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "order-3 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-3",
								children: [
									panels.today && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChamferPanel, {
										title: "Today",
										meta: shortDate,
										palette,
										onClose: () => setPanels((p) => ({
											...p,
											today: false
										})),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] font-mono uppercase tracking-[0.08em]",
													style: { color: palette.accent },
													children: "now"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-sm font-semibold text-white leading-snug",
													children: telemetry.nextTaskTitle ? telemetry.nextTaskTitle : savedReports.length > 0 ? `${savedReports.length} research dossier${savedReports.length === 1 ? "" : "s"} saved.` : "Ready for live web research."
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-white/55",
													children: telemetry.pendingTasksCount > 0 ? `${telemetry.pendingTasksCount} pending task${telemetry.pendingTasksCount === 1 ? "" : "s"} in Task Center.` : "Try asking: \"Faiza, research RTX 5080.\""
												})
											]
										})
									}),
									panels.storage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChamferPanel, {
										title: "Storage",
										meta: sys.storageFreeLabel,
										palette,
										onClose: () => setPanels((p) => ({
											...p,
											storage: false
										})),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-6 gap-1.5 pt-2 pb-1 items-end h-28",
											children: storageBars.map((bar) => {
												const barColor = bar.tone === "gold" ? "#F59E0B" : palette.accent;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-col items-center gap-1 h-full justify-end",
													title: `${bar.title}: ${bar.value}`,
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "relative w-full max-w-[26px] h-16 border border-white/25 bg-black/35 flex items-end overflow-hidden",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "w-full transition-all duration-500",
																style: {
																	height: `${bar.pct}%`,
																	background: `linear-gradient(180deg, ${barColor} 0%, rgba(15,4,7,0.85) 100%)`,
																	boxShadow: `0 0 12px ${bar.tone === "gold" ? "rgba(245,158,11,0.45)" : palette.accentGlow}`
																}
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-white/45" })]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-mono text-[9.5px] font-semibold text-white/90",
															children: bar.label
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-mono text-[8.5px] text-white/50 truncate max-w-full",
															children: bar.value
														})
													]
												}, bar.label);
											})
										})
									}),
									panels.accounts && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChamferPanel, {
										title: "Accounts",
										meta: `${connectedAccountsCount} of ${accounts.length} ready`,
										palette,
										onClose: () => setPanels((p) => ({
											...p,
											accounts: false
										})),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-2 gap-2",
											children: accounts.map((acc) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => onOpenAccountTarget?.(acc.target),
												className: "flex items-center gap-2 text-left rounded px-1.5 py-1 hover:bg-white/10 transition-colors min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "w-5 h-5 rounded-full flex items-center justify-center border shrink-0",
													style: {
														borderColor: acc.ok ? palette.accent : "rgba(255,255,255,0.2)",
														backgroundColor: acc.ok ? palette.accentSoft : "transparent"
													},
													children: acc.id === "gmail" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, {
														className: "w-2.5 h-2.5",
														style: { color: acc.ok ? palette.accent : "rgba(255,255,255,0.45)" }
													}) : acc.id === "browser" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Compass, {
														className: "w-2.5 h-2.5",
														style: { color: palette.accent }
													}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, {
														className: "w-2.5 h-2.5",
														style: { color: acc.ok ? palette.accent : "rgba(255,255,255,0.45)" }
													})
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[10.5px] font-medium text-white truncate leading-tight",
														children: acc.label
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[9px] text-white/50 truncate leading-tight",
														children: acc.status
													})]
												})]
											}, acc.id))
										})
									})
								]
							})
						]
					})
				]
			}),
			typeModalOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4",
				onClick: () => setTypeModalOpen(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("form", {
					onSubmit: handleSubmit,
					onClick: (e) => e.stopPropagation(),
					className: "itachi-chamfer w-full max-w-lg p-[1px]",
					style: {
						background: palette.accent,
						boxShadow: `0 0 36px ${palette.accentGlow}`
					},
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "itachi-chamfer p-4 sm:p-5 space-y-3",
						style: { backgroundColor: `rgba(${palette.panelBg}, 0.96)` },
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-xs uppercase tracking-[0.14em]",
									style: { color: palette.accent },
									children: "Run Research Query"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setTypeModalOpen(false),
									className: "text-white/60 hover:text-white",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								autoFocus: true,
								value: queryInput,
								onChange: (e) => setQueryInput(e.target.value),
								placeholder: "Example: NVIDIA, RTX 5080, Mr. Bean, Itachi Uchiha...",
								className: "w-full px-3.5 py-2.5 text-sm bg-black/60 border text-white placeholder:text-white/40 focus:outline-none",
								style: { borderColor: palette.border }
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-end gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setTypeModalOpen(false),
									className: "px-3 py-1.5 text-xs text-white/75 border border-white/15 hover:bg-white/10",
									children: "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: !queryInput.trim() || isResearching,
									className: "px-4 py-1.5 text-xs font-semibold text-white border disabled:opacity-40",
									style: {
										borderColor: palette.accent,
										backgroundColor: palette.accent
									},
									children: "Research Now"
								})]
							})
						]
					})
				})
			}),
			drawerMode !== "none" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end",
				onClick: () => setDrawerMode("none"),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
					className: "w-full max-w-md h-full border-l flex flex-col overflow-hidden",
					style: {
						backgroundColor: `rgba(${palette.panelBg}, 0.96)`,
						borderColor: palette.border
					},
					onClick: (e) => e.stopPropagation(),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "shrink-0 px-4 py-3.5 border-b flex items-center justify-between gap-2",
						style: { borderColor: palette.border },
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-sm font-semibold text-white",
							children: drawerMode === "appearance" ? "Itachi Research Appearance" : "Saved Reports"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setDrawerMode("none"),
							"aria-label": "Close panel",
							className: "p-1.5 text-white/75 hover:bg-white/10",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex-1 overflow-y-auto p-4",
						children: drawerMode === "appearance" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CharacterAppearanceSettings, {
							settings,
							userKey,
							characterImageUrl,
							onChange: onChangeSettings,
							onSave: onSaveSettings,
							onCharacterChanged,
							compact: true
						}) : savedReports.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-white/60 py-10 text-center",
							children: "No saved research reports yet. Open any research result and click Save."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2.5",
							children: savedReports.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "itachi-chamfer-sm border p-3 flex items-start justify-between gap-2",
								style: {
									borderColor: palette.border,
									backgroundColor: palette.surfaceBg
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										onOpenSavedReport(item);
										setMinimized(false);
										setDrawerMode("none");
									},
									className: "text-left flex-1 min-w-0",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[10px] font-mono uppercase tracking-[0.08em]",
											style: { color: palette.accent },
											children: [
												item.category,
												" · ",
												item.sourceCount,
												" sources"
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "mt-0.5 text-sm font-semibold text-white truncate",
											children: item.topic
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "mt-1 text-xs text-white/65 line-clamp-2",
											children: item.summary
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": `Delete ${item.topic}`,
									onClick: () => onDeleteSavedReport(item.id),
									className: "p-1.5 text-white/55 hover:text-rose-300 hover:bg-rose-500/15 shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
								})]
							}, item.id))
						})
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pointer-events-none absolute inset-x-0 bottom-2 sm:bottom-3 z-40 px-2 flex justify-center",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pointer-events-auto itachi-glow-strong max-w-full",
					style: { "--hud-glow": palette.accentGlow },
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "itachi-chamfer-dock p-[1.2px] max-w-full",
						style: { background: `linear-gradient(90deg, ${palette.accent}, rgba(255,255,255,0.4), ${palette.accent})` },
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
							"aria-label": "Itachi HUD dock",
							className: "itachi-chamfer-dock flex items-center gap-0.5 sm:gap-1 px-2 sm:px-3 py-1.5 backdrop-blur-xl overflow-x-auto no-scrollbar",
							style: { backgroundColor: `rgba(${palette.panelBg}, 0.94)` },
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Mic,
									label: "Talk",
									active: telemetry.micActive,
									accent: palette.accent,
									onClick: onToggleMic
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Keyboard,
									label: "Type",
									active: typeModalOpen,
									accent: palette.accent,
									onClick: () => {
										if (!report && inputRef.current) inputRef.current.focus();
										else setTypeModalOpen(true);
									}
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Calendar,
									label: "Today",
									active: panels.today,
									accent: palette.accent,
									onClick: () => togglePanelGroup("today")
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Activity,
									label: "System",
									active: panels.cores && panels.system,
									accent: palette.accent,
									onClick: () => togglePanelGroup("system")
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: HardDrive,
									label: "Storage",
									active: panels.storage,
									accent: palette.accent,
									onClick: () => togglePanelGroup("storage")
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Link2,
									label: "Accounts",
									active: panels.accounts,
									accent: palette.accent,
									onClick: () => togglePanelGroup("accounts")
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Bookmark,
									label: "Saved",
									active: drawerMode === "saved",
									accent: palette.accent,
									onClick: () => setDrawerMode(drawerMode === "saved" ? "none" : "saved")
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Search,
									label: "Sharingan",
									active: false,
									accent: palette.accent,
									onClick: handleCycleTheme
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: Settings,
									label: "Controls",
									active: drawerMode === "appearance",
									accent: palette.accent,
									onClick: () => setDrawerMode(drawerMode === "appearance" ? "none" : "appearance")
								}),
								onBackHome && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DockButton, {
									icon: X,
									label: "Close",
									active: false,
									accent: palette.accent,
									onClick: onBackHome
								})
							]
						})
					})
				})
			})
		]
	});
};
var DockButton = ({ icon: Icon, label, active, accent, onClick }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
	type: "button",
	onClick,
	className: "flex flex-col items-center justify-center gap-0.5 px-2 sm:px-2.5 py-1 rounded-md min-w-[46px] sm:min-w-[54px] transition-colors hover:bg-white/10 shrink-0",
	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "w-6 h-6 rounded-full flex items-center justify-center border",
		style: {
			borderColor: active ? accent : "rgba(255,255,255,0.28)",
			backgroundColor: active ? "rgba(239,68,68,0.18)" : "rgba(0,0,0,0.4)"
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			className: "w-3 h-3",
			style: { color: active ? accent : "rgba(255,255,255,0.85)" }
		})
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "text-[9.5px] font-medium whitespace-nowrap",
		style: { color: active ? "#FFFFFF" : "rgba(255,255,255,0.72)" },
		children: label
	})]
});
// src/pages/Research/ItachiResearchPage.tsx
var PENDING_TOPIC_KEY = "faiza_pending_research_topic_v1";
var ItachiResearchPage = () => {
	const { firebaseUser, setActivePage, speakText, stopSpeaking, isSpeaking, health, audioLevel, continuousVoiceActive, liveUserTranscript, toggleContinuousVoice, gmailConnected, openGmailHub, conversations, memories, assistantItems, preferences } = useFaiza();
	const userKey = firebaseUser?.uid || null;
	const [settings, setSettings] = (0, import_react.useState)(() => loadLocalItachiSettings(userKey));
	const [characterImageUrl, setCharacterImageUrl] = (0, import_react.useState)(null);
	const [report, setReport] = (0, import_react.useState)(null);
	const [isResearching, setIsResearching] = (0, import_react.useState)(false);
	const [researchError, setResearchError] = (0, import_react.useState)(null);
	const [savedReports, setSavedReports] = (0, import_react.useState)(() => loadLocalSavedReports(userKey));
	const [followUps, setFollowUps] = (0, import_react.useState)([]);
	const [followUpLoading, setFollowUpLoading] = (0, import_react.useState)(false);
	const [followUpError, setFollowUpError] = (0, import_react.useState)(null);
	const settingsRef = (0, import_react.useRef)(settings);
	settingsRef.current = settings;
	const runResearch = (0, import_react.useCallback)(async (topic) => {
		const clean = topic.trim();
		if (!clean) return;
		setIsResearching(true);
		setResearchError(null);
		setFollowUps([]);
		setFollowUpError(null);
		try {
			const nextReport = await researchClient.runResearch(clean);
			setReport(nextReport);
		} catch (err) {
			setResearchError(err instanceof Error ? err.message : "Research request failed.");
		} finally {
			setIsResearching(false);
		}
	}, []);
	(0, import_react.useEffect)(() => {
		let cancelled = false;
		setSettings(loadLocalItachiSettings(userKey));
		setSavedReports(loadLocalSavedReports(userKey));
		loadPrivateCharacterImage(userKey).then((stored) => {
			if (!cancelled) setCharacterImageUrl(stored?.dataUrl || null);
		});
		researchClient.getSettings().then((remote) => {
			if (!cancelled && remote) {
				const merged = saveLocalItachiSettings(normalizeItachiResearchSettings({
					...DEFAULT_ITACHI_RESEARCH_SETTINGS,
					...remote
				}), userKey);
				setSettings(merged);
			}
		});
		researchClient.listSavedReports().then((remoteReports) => {
			if (!cancelled && Array.isArray(remoteReports) && remoteReports.length > 0) setSavedReports(remoteReports);
		}).catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [userKey]);
	(0, import_react.useEffect)(() => {
		const onSettingsUpdated = (e) => {
			const detail = e.detail;
			if (detail) setSettings(normalizeItachiResearchSettings(detail));
		};
		const onCharacterUpdated = () => {
			loadPrivateCharacterImage(userKey).then((stored) => {
				setCharacterImageUrl(stored?.dataUrl || null);
			});
		};
		const onRunTopicEvent = (e) => {
			const topic = e.detail;
			if (typeof topic === "string" && topic.trim()) {
				try {
					window.sessionStorage.removeItem(PENDING_TOPIC_KEY);
				} catch {}
				runResearch(topic.trim());
			}
		};
		window.addEventListener("faiza:itachi-settings-updated", onSettingsUpdated);
		window.addEventListener("faiza:itachi-character-updated", onCharacterUpdated);
		window.addEventListener("faiza:run-research", onRunTopicEvent);
		return () => {
			window.removeEventListener("faiza:itachi-settings-updated", onSettingsUpdated);
			window.removeEventListener("faiza:itachi-character-updated", onCharacterUpdated);
			window.removeEventListener("faiza:run-research", onRunTopicEvent);
		};
	}, [runResearch, userKey]);
	(0, import_react.useEffect)(() => {
		try {
			const pending = window.sessionStorage.getItem(PENDING_TOPIC_KEY);
			if (pending && pending.trim()) {
				window.sessionStorage.removeItem(PENDING_TOPIC_KEY);
				runResearch(pending.trim());
			}
		} catch {}
	}, [runResearch]);
	const handleChangeSettings = (0, import_react.useCallback)((patch) => {
		setSettings((prev) => normalizeItachiResearchSettings({
			...prev,
			...patch
		}));
	}, []);
	const handleSaveSettings = (0, import_react.useCallback)(async () => {
		const saved = saveLocalItachiSettings(settingsRef.current, userKey);
		setSettings(saved);
		try {
			await researchClient.saveSettings(saved);
		} catch {}
	}, [userKey]);
	const handleSaveReport = (0, import_react.useCallback)(async (target) => {
		const localNext = saveLocalReport(target, userKey);
		setSavedReports(localNext);
		try {
			const remoteNext = await researchClient.saveReport(target);
			setSavedReports(remoteNext);
		} catch {}
	}, [userKey]);
	const handleDeleteSavedReport = (0, import_react.useCallback)(async (id) => {
		const localNext = deleteLocalReport(id, userKey);
		setSavedReports(localNext);
		try {
			const remoteNext = await researchClient.deleteReport(id);
			setSavedReports(remoteNext);
		} catch {}
	}, [userKey]);
	const handleAskFollowUp = (0, import_react.useCallback)(async (question) => {
		if (!report) return;
		const userMsg = {
			id: `fu_u_${Date.now()}`,
			role: "user",
			content: question,
			createdAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		setFollowUps((prev) => [...prev, userMsg]);
		setFollowUpLoading(true);
		setFollowUpError(null);
		try {
			const result = await researchClient.askFollowUp({
				topic: report.topic,
				question,
				summary: report.summary,
				overview: report.overview,
				keyFindings: report.keyFindings
			});
			const aiMsg = {
				id: `fu_a_${Date.now()}`,
				role: "assistant",
				content: result.answer,
				sourceIds: result.sources.map((s) => s.id),
				createdAt: (/* @__PURE__ */ new Date()).toISOString()
			};
			setFollowUps((prev) => [...prev, aiMsg]);
		} catch (err) {
			setFollowUpError(err instanceof Error ? err.message : "Follow-up request failed.");
		} finally {
			setFollowUpLoading(false);
		}
	}, [report]);
	const telemetry = (0, import_react.useMemo)(() => {
		const pendingTasks = (assistantItems || []).filter((item) => !item.completed);
		return {
			coreConnected: (typeof navigator === "undefined" ? true : navigator.onLine) && (!health || health.database !== "ERROR"),
			micActive: continuousVoiceActive,
			isSpeaking,
			audioLevel,
			liveTranscript: liveUserTranscript || "",
			gmailConnected,
			conversationsCount: (conversations || []).length,
			memoriesCount: (memories || []).length,
			pendingTasksCount: pendingTasks.length,
			nextTaskTitle: pendingTasks[0]?.title || null,
			voiceLabel: preferences.voiceId || "Kore"
		};
	}, [
		assistantItems,
		audioLevel,
		continuousVoiceActive,
		conversations,
		gmailConnected,
		health,
		isSpeaking,
		liveUserTranscript,
		memories,
		preferences.voiceId
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ItachiSharinganHUD, {
		settings,
		userKey,
		characterImageUrl,
		report,
		isResearching,
		researchError,
		savedReports,
		followUps,
		followUpLoading,
		followUpError,
		telemetry,
		onRunResearch: (topic) => void runResearch(topic),
		onClearReport: () => {
			setReport(null);
			setFollowUps([]);
			setFollowUpError(null);
		},
		onSaveReport: (r) => void handleSaveReport(r),
		onOpenSavedReport: (item) => {
			setReport(item.report);
			setFollowUps([]);
			setFollowUpError(null);
		},
		onDeleteSavedReport: (id) => void handleDeleteSavedReport(id),
		onAskFollowUp: (q) => void handleAskFollowUp(q),
		onSpeakText: (txt) => void speakText(txt),
		onStopSpeaking: stopSpeaking,
		onToggleMic: () => void toggleContinuousVoice(),
		onOpenAccountTarget: (target) => {
			if (target === "gmail") openGmailHub("compose");
			else if (target === "browser") setActivePage("browser");
			else if (target === "tools") setActivePage("tools");
			else setActivePage("settings");
		},
		onChangeSettings: handleChangeSettings,
		onSaveSettings: handleSaveSettings,
		onCharacterChanged: (url, fileName) => {
			setCharacterImageUrl(url);
			setSettings((prev) => saveLocalItachiSettings({
				...prev,
				hasCharacterImage: Boolean(url),
				characterFileName: fileName
			}, userKey));
		},
		onBackHome: () => setActivePage("hud")
	});
};
export { ItachiResearchPage };
