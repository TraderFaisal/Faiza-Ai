import { a as resolveApiUrl, c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { Ct as auth, St as getDeviceHeaders } from "./FaizaContext-CnRDdlk4.js";
import { t as Save } from "./save-C6wZuhhA.js";
import { t as Upload } from "./upload-DUGrKpJ_.js";
import { Jt as EyeOff, V as Trash2, at as RotateCcw, dn as Check, qt as Eye } from "./index-DypMjaRc.js";
// src/types/research.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var DEFAULT_CHARACTER_APPEARANCE = {
	showCharacter: true,
	opacity: 68,
	scale: 100,
	posX: 0,
	posY: 0,
	blur: 0,
	autoDimOnMobile: true,
	hasCharacterImage: false,
	characterFileName: null
};
var DEFAULT_ITACHI_RESEARCH_SETTINGS = {
	...DEFAULT_CHARACTER_APPEARANCE,
	uiTheme: "itachi_sharingan",
	researchPanelOpacity: 88,
	animationIntensity: "balanced",
	hudEffectsEnabled: true,
	reducedMotion: false
};
function clampNumber(value, min, max, fallback) {
	const num = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(num)) return fallback;
	return Math.min(max, Math.max(min, num));
}
function normalizeItachiResearchSettings(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	const uiTheme = src.uiTheme === "classic" || src.uiTheme === "itachi_gold" || src.uiTheme === "itachi_sharingan" ? src.uiTheme : DEFAULT_ITACHI_RESEARCH_SETTINGS.uiTheme;
	const animationIntensity = src.animationIntensity === "low" || src.animationIntensity === "balanced" || src.animationIntensity === "high" ? src.animationIntensity : DEFAULT_ITACHI_RESEARCH_SETTINGS.animationIntensity;
	return {
		uiTheme,
		showCharacter: typeof src.showCharacter === "boolean" ? src.showCharacter : DEFAULT_ITACHI_RESEARCH_SETTINGS.showCharacter,
		opacity: Math.round(clampNumber(src.opacity, 0, 100, DEFAULT_ITACHI_RESEARCH_SETTINGS.opacity)),
		scale: Math.round(clampNumber(src.scale, 40, 180, DEFAULT_ITACHI_RESEARCH_SETTINGS.scale)),
		posX: Math.round(clampNumber(src.posX, -45, 45, DEFAULT_ITACHI_RESEARCH_SETTINGS.posX)),
		posY: Math.round(clampNumber(src.posY, -35, 35, DEFAULT_ITACHI_RESEARCH_SETTINGS.posY)),
		blur: Math.round(clampNumber(src.blur, 0, 16, DEFAULT_ITACHI_RESEARCH_SETTINGS.blur) * 10) / 10,
		autoDimOnMobile: typeof src.autoDimOnMobile === "boolean" ? src.autoDimOnMobile : DEFAULT_ITACHI_RESEARCH_SETTINGS.autoDimOnMobile,
		researchPanelOpacity: Math.round(clampNumber(src.researchPanelOpacity, 45, 98, DEFAULT_ITACHI_RESEARCH_SETTINGS.researchPanelOpacity)),
		animationIntensity,
		hudEffectsEnabled: typeof src.hudEffectsEnabled === "boolean" ? src.hudEffectsEnabled : DEFAULT_ITACHI_RESEARCH_SETTINGS.hudEffectsEnabled,
		reducedMotion: typeof src.reducedMotion === "boolean" ? src.reducedMotion : DEFAULT_ITACHI_RESEARCH_SETTINGS.reducedMotion,
		hasCharacterImage: Boolean(src.hasCharacterImage),
		characterFileName: typeof src.characterFileName === "string" && src.characterFileName.trim() ? src.characterFileName.trim().slice(0, 120) : null
	};
}
function getResearchThemePalette(theme) {
	if (theme === "classic") return {
		id: "classic",
		label: "Classic",
		description: "Deep slate obsidian with ice-cyan telemetry",
		accent: "#38BDF8",
		accentSoft: "rgba(56, 189, 248, 0.14)",
		accentGlow: "rgba(56, 189, 248, 0.34)",
		secondary: "#A78BFA",
		border: "rgba(56, 189, 248, 0.38)",
		panelBg: "9, 14, 26",
		surfaceBg: "rgba(15, 23, 42, 0.72)",
		textPrimary: "#F1F5F9",
		textMuted: "#94A3B8",
		coreRing: "#38BDF8",
		coreIris: "#0EA5E9",
		canvasBg: "#060A14"
	};
	if (theme === "itachi_gold") return {
		id: "itachi_gold",
		label: "Itachi Gold",
		description: "Charcoal black fused with ember gold and deep crimson",
		accent: "#F59E0B",
		accentSoft: "rgba(245, 158, 11, 0.14)",
		accentGlow: "rgba(245, 158, 11, 0.36)",
		secondary: "#DC2626",
		border: "rgba(245, 158, 11, 0.44)",
		panelBg: "14, 10, 8",
		surfaceBg: "rgba(24, 17, 12, 0.76)",
		textPrimary: "#FEF3C7",
		textMuted: "#C2B29A",
		coreRing: "#F59E0B",
		coreIris: "#B91C1C",
		canvasBg: "#090706"
	};
	return {
		id: "itachi_sharingan",
		label: "Itachi Sharingan",
		description: "Pitch black and luminous crimson Mangekyō HUD",
		accent: "#EF4444",
		accentSoft: "rgba(239, 68, 68, 0.16)",
		accentGlow: "rgba(220, 38, 38, 0.44)",
		secondary: "#FB7185",
		border: "rgba(239, 68, 68, 0.48)",
		panelBg: "15, 4, 7",
		surfaceBg: "rgba(26, 7, 11, 0.74)",
		textPrimary: "#FEE2E2",
		textMuted: "#C4A1A6",
		coreRing: "#EF4444",
		coreIris: "#991B1B",
		canvasBg: "#060203"
	};
}
// src/services/research/characterStorage.ts
var SETTINGS_STORAGE_KEY = "faiza_itachi_research_settings_v1";
var SAVED_REPORTS_STORAGE_KEY = "faiza_itachi_saved_reports_v1";
var IDB_NAME = "faiza_itachi_private_media_v1";
var IDB_STORE = "character_images";
var MAX_CHARACTER_BYTES = 6291456;
var MAX_LOCAL_REPORTS = 20;
var ALLOWED_IMAGE_TYPES = /* @__PURE__ */ new Set([
	"image/png",
	"image/jpeg",
	"image/webp"
]);
function getScopeKey(userKey) {
	return (userKey || "local_default").trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "local_default";
}
function hasLocalStorage() {
	try {
		return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
	} catch {
		return false;
	}
}
function hasIndexedDb() {
	try {
		return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
	} catch {
		return false;
	}
}
function openCharacterDb() {
	return new Promise((resolve, reject) => {
		const req = window.indexedDB.open(IDB_NAME, 1);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error || /* @__PURE__ */ new Error("Failed to open private image storage."));
	});
}
function validateCharacterFile(file) {
	if (!file) return {
		ok: false,
		error: "No image file selected."
	};
	if (!ALLOWED_IMAGE_TYPES.has(file.type)) return {
		ok: false,
		error: "Please upload a PNG, JPG/JPEG, or WebP image."
	};
	if (file.size <= 0) return {
		ok: false,
		error: "Selected image file is empty."
	};
	if (file.size > MAX_CHARACTER_BYTES) return {
		ok: false,
		error: "Image must be 6 MB or smaller."
	};
	return { ok: true };
}
function fileToDataUrl(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string" && reader.result.startsWith("data:image/")) resolve(reader.result);
			else reject(/* @__PURE__ */ new Error("Could not read uploaded image."));
		};
		reader.onerror = () => reject(/* @__PURE__ */ new Error("Failed to read uploaded image file."));
		reader.readAsDataURL(file);
	});
}
async function verifyImageMagicBytes(file) {
	const buf = await file.slice(0, 12).arrayBuffer();
	const bytes = new Uint8Array(buf);
	if (bytes.length < 12) return false;
	if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return true;
	if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return true;
	if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) return true;
	return false;
}
async function savePrivateCharacterImage(file, userKey) {
	const validation = validateCharacterFile(file);
	if (!validation.ok) throw new Error(validation.error);
	if (!await verifyImageMagicBytes(file)) throw new Error("File contents do not match a valid PNG, JPEG, or WebP image.");
	const dataUrl = await fileToDataUrl(file);
	const safeName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 100) || "character.png";
	const record = {
		dataUrl,
		mimeType: file.type,
		fileName: safeName,
		sizeBytes: file.size,
		updatedAt: (/* @__PURE__ */ new Date()).toISOString()
	};
	if (!hasIndexedDb()) throw new Error("Private local image storage is unavailable in this browser.");
	const db = await openCharacterDb();
	const key = getScopeKey(userKey);
	await new Promise((resolve, reject) => {
		const tx = db.transaction(IDB_STORE, "readwrite");
		tx.objectStore(IDB_STORE).put(record, key);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error || /* @__PURE__ */ new Error("Failed to store character image."));
	});
	db.close();
	return record;
}
async function loadPrivateCharacterImage(userKey) {
	if (!hasIndexedDb()) return null;
	try {
		const db = await openCharacterDb();
		const key = getScopeKey(userKey);
		const result = await new Promise((resolve, reject) => {
			const req = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
			req.onsuccess = () => {
				const val = req.result;
				if (val && typeof val.dataUrl === "string" && val.dataUrl.startsWith("data:image/")) resolve(val);
				else resolve(null);
			};
			req.onerror = () => reject(req.error);
		});
		db.close();
		return result;
	} catch {
		return null;
	}
}
async function removePrivateCharacterImage(userKey) {
	if (!hasIndexedDb()) return;
	try {
		const db = await openCharacterDb();
		const key = getScopeKey(userKey);
		await new Promise((resolve, reject) => {
			const tx = db.transaction(IDB_STORE, "readwrite");
			tx.objectStore(IDB_STORE).delete(key);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
		db.close();
	} catch {}
}
function loadLocalItachiSettings(userKey) {
	if (!hasLocalStorage()) return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
	try {
		const scoped = `${SETTINGS_STORAGE_KEY}:${getScopeKey(userKey)}`;
		const raw = window.localStorage.getItem(scoped) || window.localStorage.getItem(SETTINGS_STORAGE_KEY);
		if (!raw) return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
		return normalizeItachiResearchSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
	}
}
function saveLocalItachiSettings(settings, userKey) {
	const normalized = normalizeItachiResearchSettings(settings);
	if (hasLocalStorage()) try {
		const scoped = `${SETTINGS_STORAGE_KEY}:${getScopeKey(userKey)}`;
		window.localStorage.setItem(scoped, JSON.stringify(normalized));
		window.dispatchEvent(new CustomEvent("faiza:itachi-settings-updated", { detail: normalized }));
	} catch {}
	return normalized;
}
function notifyCharacterImageChanged() {
	if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("faiza:itachi-character-updated"));
}
function loadLocalSavedReports(userKey) {
	if (!hasLocalStorage()) return [];
	try {
		const raw = window.localStorage.getItem(`${SAVED_REPORTS_STORAGE_KEY}:${getScopeKey(userKey)}`);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((item) => Boolean(item && typeof item.id === "string" && item.report && typeof item.topic === "string"));
	} catch {
		return [];
	}
}
function saveLocalReport(report, userKey) {
	const existing = loadLocalSavedReports(userKey).filter((item) => item.id !== report.id);
	const next = [{
		id: report.id,
		topic: report.topic,
		category: report.category,
		summary: report.summary,
		sourceCount: report.sources.length,
		imageCount: report.images.length,
		savedAt: (/* @__PURE__ */ new Date()).toISOString(),
		report: {
			...report,
			savedAt: (/* @__PURE__ */ new Date()).toISOString()
		}
	}, ...existing].slice(0, MAX_LOCAL_REPORTS);
	if (hasLocalStorage()) try {
		window.localStorage.setItem(`${SAVED_REPORTS_STORAGE_KEY}:${getScopeKey(userKey)}`, JSON.stringify(next));
	} catch {}
	return next;
}
function deleteLocalReport(reportId, userKey) {
	const next = loadLocalSavedReports(userKey).filter((item) => item.id !== reportId);
	if (hasLocalStorage()) try {
		window.localStorage.setItem(`${SAVED_REPORTS_STORAGE_KEY}:${getScopeKey(userKey)}`, JSON.stringify(next));
	} catch {}
	return next;
}
// src/components/Research/CharacterAppearanceSettings.tsx
var import_jsx_runtime = require_jsx_runtime();
var THEME_OPTIONS = [
	"classic",
	"itachi_gold",
	"itachi_sharingan"
];
var INTENSITY_OPTIONS = [
	{
		id: "low",
		label: "Low"
	},
	{
		id: "balanced",
		label: "Balanced"
	},
	{
		id: "high",
		label: "High"
	}
];
var CharacterAppearanceSettings = ({ settings, userKey, characterImageUrl, onChange, onSave, onCharacterChanged, compact = false }) => {
	const fileInputRef = (0, import_react.useRef)(null);
	const [uploadError, setUploadError] = (0, import_react.useState)(null);
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [savedNotice, setSavedNotice] = (0, import_react.useState)(false);
	const palette = getResearchThemePalette(settings.uiTheme);
	const handleFilePicked = async (e) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setUploadError(null);
		setBusy(true);
		try {
			const stored = await savePrivateCharacterImage(file, userKey);
			onCharacterChanged(stored.dataUrl, stored.fileName);
			onChange({
				hasCharacterImage: true,
				characterFileName: stored.fileName,
				showCharacter: true
			});
			notifyCharacterImageChanged();
		} catch (err) {
			setUploadError(err instanceof Error ? err.message : "Could not load image.");
		} finally {
			setBusy(false);
		}
	};
	const handleRemove = async () => {
		setUploadError(null);
		setBusy(true);
		try {
			await removePrivateCharacterImage(userKey);
			onCharacterChanged(null, null);
			onChange({
				hasCharacterImage: false,
				characterFileName: null
			});
			notifyCharacterImageChanged();
		} finally {
			setBusy(false);
		}
	};
	const handleResetPosition = () => {
		onChange({
			opacity: DEFAULT_CHARACTER_APPEARANCE.opacity,
			scale: DEFAULT_CHARACTER_APPEARANCE.scale,
			posX: DEFAULT_CHARACTER_APPEARANCE.posX,
			posY: DEFAULT_CHARACTER_APPEARANCE.posY,
			blur: DEFAULT_CHARACTER_APPEARANCE.blur,
			autoDimOnMobile: DEFAULT_CHARACTER_APPEARANCE.autoDimOnMobile
		});
	};
	const handleSave = async () => {
		setBusy(true);
		try {
			await onSave();
			setSavedNotice(true);
			setTimeout(() => setSavedNotice(false), 1800);
		} finally {
			setBusy(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: compact ? "space-y-4" : "space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center justify-between gap-2",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-semibold uppercase tracking-[0.08em]",
						style: { color: palette.textMuted },
						children: "UI Theme"
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 sm:grid-cols-3 gap-2",
					children: THEME_OPTIONS.map((themeId) => {
						const tp = getResearchThemePalette(themeId);
						const active = settings.uiTheme === themeId;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onChange({ uiTheme: themeId }),
							className: "p-3 rounded-xl border text-left transition-all",
							style: {
								borderColor: active ? tp.accent : "rgba(255,255,255,0.12)",
								backgroundColor: active ? tp.accentSoft : "rgba(255,255,255,0.03)"
							},
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center gap-2 text-xs font-semibold text-white",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "w-2.5 h-2.5 rounded-full shrink-0",
										style: { backgroundColor: tp.accent }
									}), tp.label]
								}), active && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {
									className: "w-3.5 h-3.5",
									style: { color: tp.accent }
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-[11px] text-white/60 leading-snug",
								children: tp.description
							})]
						}, themeId);
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-xl border p-3.5 space-y-3",
				style: {
					borderColor: palette.border,
					backgroundColor: palette.surfaceBg
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-semibold text-white",
								children: "Character Background"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-white/65 mt-0.5 leading-relaxed",
								children: "Stored privately on this device only. Transparent PNG recommended (JPG/WebP up to 6 MB). Leave empty for a clean dark background."
							})]
						}), characterImageUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-12 h-12 rounded-lg border border-white/15 bg-black/50 overflow-hidden shrink-0 flex items-center justify-center",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: characterImageUrl,
								alt: "Uploaded character preview",
								className: "w-full h-full object-contain"
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: fileInputRef,
						type: "file",
						accept: "image/png,image/jpeg,image/webp",
						onChange: (e) => void handleFilePicked(e),
						className: "hidden"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: () => fileInputRef.current?.click(),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white border transition-colors hover:bg-white/10 disabled:opacity-50 whitespace-nowrap",
								style: {
									borderColor: palette.accent,
									backgroundColor: palette.accentSoft
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: characterImageUrl ? "Replace Character" : "Upload Character" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: !characterImageUrl,
								onClick: () => onChange({ showCharacter: !settings.showCharacter }),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-white/90 border border-white/15 hover:bg-white/10 disabled:opacity-40 whitespace-nowrap",
								children: [settings.showCharacter ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: settings.showCharacter ? "Hide Character" : "Show Character" })]
							}),
							characterImageUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: () => void handleRemove(),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-200 border border-rose-500/35 hover:bg-rose-500/15 disabled:opacity-50 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Remove" })]
							})
						]
					}),
					settings.characterFileName && characterImageUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-[11px] text-white/55 truncate",
						children: ["Active file: ", settings.characterFileName]
					}),
					uploadError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2",
						children: uploadError
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderControl, {
						label: "Character Opacity",
						value: settings.opacity,
						min: 0,
						max: 100,
						unit: "%",
						accent: palette.accent,
						onChange: (v) => onChange({ opacity: v })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderControl, {
						label: "Character Size",
						value: settings.scale,
						min: 40,
						max: 180,
						unit: "%",
						accent: palette.accent,
						onChange: (v) => onChange({ scale: v })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderControl, {
						label: "Horizontal Position",
						value: settings.posX,
						min: -45,
						max: 45,
						unit: "%",
						accent: palette.accent,
						onChange: (v) => onChange({ posX: v })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderControl, {
						label: "Vertical Position",
						value: settings.posY,
						min: -35,
						max: 35,
						unit: "%",
						accent: palette.accent,
						onChange: (v) => onChange({ posY: v })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderControl, {
						label: "Character Blur",
						value: settings.blur,
						min: 0,
						max: 16,
						step: .5,
						unit: "px",
						accent: palette.accent,
						onChange: (v) => onChange({ blur: v })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderControl, {
						label: "Research Panel Opacity",
						value: settings.researchPanelOpacity,
						min: 45,
						max: 98,
						unit: "%",
						accent: palette.accent,
						onChange: (v) => onChange({ researchPanelOpacity: v })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-3 pt-1",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-medium text-white/85",
							children: "Animation Intensity"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "inline-flex rounded-lg border border-white/15 overflow-hidden bg-black/30",
							children: INTENSITY_OPTIONS.map((opt) => {
								const active = settings.animationIntensity === opt.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => onChange({ animationIntensity: opt.id }),
									className: "px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
									style: active ? {
										backgroundColor: palette.accentSoft,
										color: palette.accent
									} : { color: "rgba(255,255,255,0.68)" },
									children: opt.label
								}, opt.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "HUD Visual Effects",
						description: "Animated corner brackets, scan grid, and Sharingan aura",
						checked: settings.hudEffectsEnabled,
						accent: palette.accent,
						onChange: (checked) => onChange({ hudEffectsEnabled: checked })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Auto-Dim Character on Mobile",
						description: "Lowers character opacity on small screens for easier reading",
						checked: settings.autoDimOnMobile,
						accent: palette.accent,
						onChange: (checked) => onChange({ autoDimOnMobile: checked })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Reduced Motion",
						description: "Pauses continuous rotation and pulsing effects",
						checked: settings.reducedMotion,
						accent: palette.accent,
						onChange: (checked) => onChange({ reducedMotion: checked })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: handleResetPosition,
					className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-white/80 border border-white/15 hover:bg-white/10 whitespace-nowrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Reset Position" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					disabled: busy,
					onClick: () => void handleSave(),
					className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white border transition-colors hover:opacity-95 disabled:opacity-50 whitespace-nowrap",
					style: {
						borderColor: palette.accent,
						backgroundColor: palette.accent
					},
					children: [savedNotice ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savedNotice ? "Saved" : "Save Appearance" })]
				})]
			})
		]
	});
};
var SliderControl = ({ label, value, min, max, step = 1, unit, accent, onChange }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
	className: "block space-y-1.5",
	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center justify-between text-xs",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-white/80",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "font-mono text-[11px] tabular-nums",
			style: { color: accent },
			children: [value, unit]
		})]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		type: "range",
		min,
		max,
		step,
		value,
		onChange: (e) => onChange(Number(e.target.value)),
		className: "w-full h-1.5 rounded-full cursor-pointer accent-red-500",
		style: { accentColor: accent }
	})]
});
var ToggleRow = ({ label, description, checked, accent, onChange }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
	className: "flex items-center justify-between gap-3 py-1",
	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-w-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-xs font-medium text-white/90",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-[11px] text-white/55 leading-snug",
			children: description
		})]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		role: "switch",
		"aria-checked": checked,
		onClick: () => onChange(!checked),
		className: "relative w-10 h-5 rounded-full shrink-0 transition-colors border",
		style: {
			backgroundColor: checked ? accent : "rgba(255,255,255,0.12)",
			borderColor: checked ? accent : "rgba(255,255,255,0.2)"
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white transition-transform ${checked ? "translate-x-5" : "translate-x-0"}` })
	})]
});
// src/services/research/researchClient.ts
async function getAuthHeaders() {
	const user = auth.currentUser;
	if (!user) throw new Error("Please sign in to use FAIZA Research Intelligence.");
	return {
		"Content-Type": "application/json",
		Authorization: `Bearer ${await user.getIdToken()}`,
		...getDeviceHeaders(user.uid)
	};
}
var researchClient = {
	async runResearch(topic) {
		const res = await fetch(resolveApiUrl("/api/research/query"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({ topic })
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.report) throw new Error(data.error || "Could not complete live research right now.");
		return data.report;
	},
	async searchImages(topic, limit = 8) {
		const url = resolveApiUrl(`/api/research/images?q=${encodeURIComponent(topic)}&limit=${encodeURIComponent(String(limit))}`);
		const res = await fetch(url, { headers: await getAuthHeaders() });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Image search failed.");
		return Array.isArray(data.images) ? data.images : [];
	},
	async askFollowUp(params) {
		const res = await fetch(resolveApiUrl("/api/research/followup"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.answer) throw new Error(data.error || "Follow-up research failed.");
		return {
			answer: data.answer,
			sources: Array.isArray(data.sources) ? data.sources : []
		};
	},
	async listSavedReports() {
		const res = await fetch(resolveApiUrl("/api/research/reports"), { headers: await getAuthHeaders() });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Failed to load saved reports.");
		return Array.isArray(data.reports) ? data.reports : [];
	},
	async saveReport(report) {
		const res = await fetch(resolveApiUrl("/api/research/reports"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({ report })
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !Array.isArray(data.reports)) throw new Error(data.error || "Failed to save research report.");
		return data.reports;
	},
	async deleteReport(id) {
		const res = await fetch(resolveApiUrl(`/api/research/reports/${encodeURIComponent(id)}`), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !Array.isArray(data.reports)) throw new Error(data.error || "Failed to remove saved report.");
		return data.reports;
	},
	async getSettings() {
		const res = await fetch(resolveApiUrl("/api/research/settings"), { headers: await getAuthHeaders() });
		if (!res.ok) return null;
		return (await res.json().catch(() => ({}))).settings || null;
	},
	async saveSettings(settings) {
		const res = await fetch(resolveApiUrl("/api/research/settings"), {
			method: "PUT",
			headers: await getAuthHeaders(),
			body: JSON.stringify(settings)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.settings) throw new Error(data.error || "Failed to save appearance settings.");
		return data.settings;
	}
};
export { loadLocalSavedReports as a, saveLocalReport as c, normalizeItachiResearchSettings as d, loadLocalItachiSettings as i, DEFAULT_ITACHI_RESEARCH_SETTINGS as l, CharacterAppearanceSettings as n, loadPrivateCharacterImage as o, deleteLocalReport as r, saveLocalItachiSettings as s, researchClient as t, getResearchThemePalette as u };
