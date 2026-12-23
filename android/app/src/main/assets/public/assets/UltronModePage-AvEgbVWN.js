import { a as resolveApiUrl, c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { $ as ShieldCheck, $t as Cpu, At as LoaderCircle, C as UltronCharacter, Cn as Activity, Ct as MicOff, Dt as Maximize2, F as Volume2, G as Square, Ht as Globe, J as Smartphone, M as Wrench, P as VolumeX, Qt as Database, St as Mic, V as Trash2, cn as CircleCheck, et as ShieldAlert, fn as Camera, gn as Bot, h as Markdown, it as Search, j as X, m as remarkGfm, n as UltronSettingsPanel, pn as Calculator, qt as Eye, rt as Send, st as RefreshCw, tt as Settings, ut as Play } from "./index-DypMjaRc.js";
import { t as ImagePlus } from "./image-plus-BeJBOHFx.js";
import { t as CircleX } from "./circle-x-BO5dFbzw.js";
import { Ct as auth, St as getDeviceHeaders, _t as startVoiceCapture, r as useFaiza, vt as faizaVoicePlayer } from "./FaizaContext-CnRDdlk4.js";
import { t as KeyRound } from "./key-round-CczUnJHr.js";
import { t as Save } from "./save-C6wZuhhA.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FileCode2 = createLucideIcon("file-code-2", [
	["path", {
		d: "M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4",
		key: "1pf5j1"
	}],
	["path", {
		d: "M14 2v4a2 2 0 0 0 2 2h4",
		key: "tnqrlb"
	}],
	["path", {
		d: "m5 12-3 3 3 3",
		key: "oke12k"
	}],
	["path", {
		d: "m9 18 3-3-3-3",
		key: "112psh"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var PlugZap = createLucideIcon("plug-zap", [
	["path", {
		d: "M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z",
		key: "goz73y"
	}],
	["path", {
		d: "m2 22 3-3",
		key: "19mgm9"
	}],
	["path", {
		d: "M7.5 13.5 10 11",
		key: "7xgeeb"
	}],
	["path", {
		d: "M10.5 16.5 13 14",
		key: "10btkg"
	}],
	["path", {
		d: "m18 3-4 4h6l-4 4",
		key: "16psg9"
	}]
]);
// src/types/ultron.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var DEFAULT_ULTRON_GROQ_MODEL = "llama-3.3-70b-versatile";
var DEFAULT_ULTRON_GEMINI_MODEL = "gemini-3.5-flash-lite";
var DEFAULT_ULTRON_MODE_CONFIG = {
	provider: "gemini",
	primaryProvider: "gemini",
	fallbackProvider: "groq",
	groqModel: DEFAULT_ULTRON_GROQ_MODEL,
	geminiModel: DEFAULT_ULTRON_GEMINI_MODEL,
	model: DEFAULT_ULTRON_GEMINI_MODEL,
	voiceId: "Charon",
	voiceRate: .98,
	autoSpeak: false,
	orbColor: "crimson_orange",
	orbAnimationEnabled: true,
	visualStyle: "hybrid",
	maxAgents: 4,
	maxIterations: 3,
	autonomousMode: false,
	requireConfirmation: true,
	ollamaBaseUrl: "",
	toolPermissions: {
		webSearch: true,
		browserAccess: true,
		visionAccess: true,
		memoryAccess: true,
		fileAnalysis: true,
		calculator: true,
		deviceActions: false
	}
};
var ULTRON_ORB_PALETTES = {
	crimson_orange: {
		label: "Crimson Orange",
		primary: "#FF3B1F",
		secondary: "#FF8A1F",
		core: "#FFE4C7",
		glowRgba: "rgba(255, 59, 31, 0.45)"
	},
	reactor_red: {
		label: "Reactor Red",
		primary: "#EF4444",
		secondary: "#FB7185",
		core: "#FEE2E2",
		glowRgba: "rgba(239, 68, 68, 0.48)"
	},
	solar_amber: {
		label: "Solar Amber",
		primary: "#F97316",
		secondary: "#FACC15",
		core: "#FEF3C7",
		glowRgba: "rgba(249, 115, 22, 0.45)"
	},
	obsidian_ember: {
		label: "Obsidian Ember",
		primary: "#DC2626",
		secondary: "#EA580C",
		core: "#FCA5A5",
		glowRgba: "rgba(220, 38, 38, 0.5)"
	}
};
// src/components/Ultron/UltronNeuralOrb.tsx
var import_jsx_runtime = require_jsx_runtime();
var STATE_LABELS = {
	IDLE: "STANDBY",
	LISTENING: "LISTENING",
	THINKING: "THINKING",
	RESEARCHING: "RESEARCHING",
	EXECUTING: "EXECUTING",
	SPEAKING: "SPEAKING",
	SUCCESS: "COMPLETE",
	ERROR: "ERROR"
};
/**
* OpenUltron-inspired reactive Neural Orb HUD built on crisp high-DPI Canvas2D.
* Works reliably on Web & Android WebView with zero WebGL context-loss issues.
*/
var UltronNeuralOrb = ({ state, audioLevel = 0, colorPreset = "crimson_orange", animationEnabled = true, sizePx = 220, label, sublabel, onClick }) => {
	const canvasRef = (0, import_react.useRef)(null);
	const stateRef = (0, import_react.useRef)(state);
	stateRef.current = state;
	const audioRef = (0, import_react.useRef)(audioLevel);
	audioRef.current = Math.max(0, Math.min(1, audioLevel));
	const palette = ULTRON_ORB_PALETTES[colorPreset] || ULTRON_ORB_PALETTES.crimson_orange;
	const paletteRef = (0, import_react.useRef)(palette);
	paletteRef.current = palette;
	const particles = (0, import_react.useMemo)(() => {
		const list = [];
		for (let i = 0; i < 42; i++) list.push({
			angle: i / 42 * Math.PI * 2,
			radius: .42 + i * 19 % 37 / 100,
			speed: (.28 + i * 7 % 15 * .04) * (i % 2 === 0 ? 1 : -1),
			size: 1.4 + i * 5 % 4 * .55,
			phase: i * .7 % (Math.PI * 2)
		});
		return list;
	}, []);
	(0, import_react.useEffect)(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const prefersReduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
		const allowMotion = animationEnabled && !prefersReduced;
		const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
		canvas.width = Math.round(sizePx * dpr);
		canvas.height = Math.round(sizePx * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		let rafId = 0;
		let time = 0;
		const draw = () => {
			const current = stateRef.current;
			const pal = paletteRef.current;
			const amp = audioRef.current;
			const cx = sizePx / 2;
			const cy = sizePx / 2;
			const baseR = sizePx * .29;
			const speedMul = current === "THINKING" ? 2.1 : current === "EXECUTING" ? 2.7 : current === "RESEARCHING" ? 1.8 : current === "SPEAKING" ? 1.9 + amp * 2.2 : current === "LISTENING" ? 1.4 + amp * 1.6 : current === "ERROR" ? 2.8 : .75;
			if (allowMotion) time += .016 * speedMul;
			ctx.clearRect(0, 0, sizePx, sizePx);
			const primary = current === "ERROR" ? "#FF1744" : current === "SUCCESS" ? "#FB923C" : pal.primary;
			const secondary = current === "ERROR" ? "#FF5252" : current === "SUCCESS" ? "#FDE047" : pal.secondary;
			const auraR = baseR * (1.72 + amp * .28 + Math.sin(time * 2.1) * .05);
			const aura = ctx.createRadialGradient(cx, cy, baseR * .2, cx, cy, auraR);
			aura.addColorStop(0, `${primary}55`);
			aura.addColorStop(.45, `${secondary}22`);
			aura.addColorStop(1, "rgba(0,0,0,0)");
			ctx.fillStyle = aura;
			ctx.beginPath();
			ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
			ctx.fill();
			const drawArcRing = (radius, rotation, stroke, alpha, lineWidth, segments) => {
				ctx.save();
				ctx.translate(cx, cy);
				ctx.rotate(rotation);
				ctx.strokeStyle = stroke;
				ctx.globalAlpha = alpha;
				ctx.lineWidth = lineWidth;
				ctx.lineCap = "round";
				let start = 0;
				for (const arc of segments) {
					ctx.beginPath();
					ctx.arc(0, 0, radius, start, start + arc);
					ctx.stroke();
					start += arc + .42;
				}
				ctx.restore();
			};
			const ringAlpha = current === "EXECUTING" || current === "RESEARCHING" || current === "THINKING" ? .9 : current === "IDLE" ? .48 : .78;
			drawArcRing(baseR * 1.46, time * .45, primary, ringAlpha, 1.8, [
				1.5,
				.9,
				1.1
			]);
			drawArcRing(baseR * 1.24, -time * .72, secondary, ringAlpha * .85, 1.4, [
				.9,
				1.3,
				.7,
				.8
			]);
			if (current === "EXECUTING" || current === "RESEARCHING") drawArcRing(baseR * 1.62, time * 1.25, primary, .65, 1.1, [
				.55,
				.35,
				.55,
				.35,
				.55
			]);
			const jitter = current === "ERROR" ? 5.5 : current === "SPEAKING" ? 3.2 + amp * 9 : current === "LISTENING" ? 2.2 + amp * 7 : current === "THINKING" ? 4 : 1.5;
			const coreR = baseR * (.94 + amp * .16 + Math.sin(time * 2.5) * .035);
			const grad = ctx.createRadialGradient(cx - coreR * .22, cy - coreR * .22, coreR * .08, cx, cy, coreR * 1.15);
			grad.addColorStop(0, pal.core);
			grad.addColorStop(.32, secondary);
			grad.addColorStop(.75, primary);
			grad.addColorStop(1, "#120305");
			ctx.save();
			ctx.beginPath();
			const steps = 64;
			for (let i = 0; i <= steps; i++) {
				const theta = i / steps * Math.PI * 2;
				const wave = Math.sin(theta * 5 + time * 3.1) * jitter * .55 + Math.cos(theta * 3 - time * 2.3) * jitter * .45;
				const glitch = current === "ERROR" ? Math.sin(theta * 17 + time * 14) * 3.5 : 0;
				const r = coreR + wave + glitch;
				const x = cx + Math.cos(theta) * r;
				const y = cy + Math.sin(theta) * r;
				if (i === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			ctx.closePath();
			ctx.fillStyle = grad;
			ctx.fill();
			ctx.lineWidth = 1.4;
			ctx.strokeStyle = `${pal.core}88`;
			ctx.stroke();
			ctx.restore();
			const pts = [];
			for (let i = 0; i < particles.length; i++) {
				const p = particles[i];
				const a = p.angle + time * p.speed;
				const orbit = sizePx * .5 * p.radius + Math.sin(time * 2 + p.phase) * (current === "THINKING" ? 9 : 4);
				const x = cx + Math.cos(a) * orbit;
				const y = cy + Math.sin(a) * orbit;
				pts.push({
					x,
					y
				});
				ctx.fillStyle = i % 3 === 0 ? pal.core : i % 2 === 0 ? secondary : primary;
				ctx.globalAlpha = current === "IDLE" ? .55 : .88;
				ctx.beginPath();
				ctx.arc(x, y, p.size * (current === "SPEAKING" ? 1 + amp * .5 : 1), 0, Math.PI * 2);
				ctx.fill();
			}
			if (current === "THINKING" || current === "RESEARCHING" || current === "EXECUTING") {
				ctx.strokeStyle = secondary;
				ctx.lineWidth = .7;
				for (let i = 0; i < pts.length; i += 2) {
					const next = pts[(i + 5) % pts.length];
					const dist = Math.hypot(pts[i].x - next.x, pts[i].y - next.y);
					if (dist < sizePx * .36) {
						ctx.globalAlpha = Math.max(.08, (1 - dist / (sizePx * .36)) * .42);
						ctx.beginPath();
						ctx.moveTo(pts[i].x, pts[i].y);
						ctx.lineTo(next.x, next.y);
						ctx.stroke();
					}
				}
			}
			ctx.globalAlpha = 1;
			if (allowMotion) rafId = window.requestAnimationFrame(draw);
		};
		draw();
		return () => {
			if (rafId) window.cancelAnimationFrame(rafId);
		};
	}, [
		animationEnabled,
		particles,
		sizePx
	]);
	(0, import_react.useEffect)(() => {
		const prefersReduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
		if (animationEnabled && !prefersReduced) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
		canvas.width = Math.round(sizePx * dpr);
		canvas.height = Math.round(sizePx * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const cx = sizePx / 2;
		const cy = sizePx / 2;
		const baseR = sizePx * .29;
		const primary = state === "ERROR" ? "#FF1744" : state === "SUCCESS" ? "#FB923C" : palette.primary;
		const secondary = state === "ERROR" ? "#FF5252" : state === "SUCCESS" ? "#FDE047" : palette.secondary;
		ctx.clearRect(0, 0, sizePx, sizePx);
		const aura = ctx.createRadialGradient(cx, cy, baseR * .2, cx, cy, baseR * 1.7);
		aura.addColorStop(0, `${primary}55`);
		aura.addColorStop(.45, `${secondary}22`);
		aura.addColorStop(1, "rgba(0,0,0,0)");
		ctx.fillStyle = aura;
		ctx.beginPath();
		ctx.arc(cx, cy, baseR * 1.7, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = primary;
		ctx.lineWidth = 1.6;
		ctx.globalAlpha = .72;
		ctx.beginPath();
		ctx.arc(cx, cy, baseR * 1.44, 0, Math.PI * 2);
		ctx.stroke();
		ctx.strokeStyle = secondary;
		ctx.lineWidth = 1.2;
		ctx.globalAlpha = .6;
		ctx.beginPath();
		ctx.arc(cx, cy, baseR * 1.24, 0, Math.PI * 2);
		ctx.stroke();
		ctx.globalAlpha = 1;
		const grad = ctx.createRadialGradient(cx - baseR * .2, cy - baseR * .2, baseR * .08, cx, cy, baseR);
		grad.addColorStop(0, palette.core);
		grad.addColorStop(.35, secondary);
		grad.addColorStop(.8, primary);
		grad.addColorStop(1, "#120305");
		ctx.fillStyle = grad;
		ctx.beginPath();
		ctx.arc(cx, cy, baseR * .94, 0, Math.PI * 2);
		ctx.fill();
	}, [
		animationEnabled,
		palette,
		sizePx,
		state
	]);
	const statusText = label || STATE_LABELS[state] || "STANDBY";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col items-center gap-2 select-none",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			onClick,
			"aria-label": `Ultron Neural Orb — ${statusText}`,
			className: `relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${onClick ? "cursor-pointer" : "cursor-default"}`,
			style: {
				width: sizePx,
				height: sizePx
			},
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
				ref: canvasRef,
				style: {
					width: sizePx,
					height: sizePx
				},
				className: "block rounded-full"
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "text-center space-y-0.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-mono text-[11px] tracking-[0.26em] uppercase",
				style: { color: state === "ERROR" ? "#FF5252" : palette.secondary },
				children: statusText
			}), sublabel && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-xs text-neutral-400 max-w-xs",
				children: sublabel
			})]
		})]
	});
};
// src/components/Ultron/UltronEngineSettingsPanel.tsx
var GROQ_MODELS = [
	"llama-3.3-70b-versatile",
	"llama-3.1-8b-instant",
	"meta-llama/llama-4-scout-17b-16e-instruct",
	"qwen/qwen3-32b",
	"mixtral-8x7b-32768"
];
var GEMINI_MODELS = [
	"gemini-3.5-flash-lite",
	"gemini-3.5-flash",
	"gemini-3.1-flash-lite",
	"gemini-4-hydrogen",
	"gemini-helium"
];
var OPENROUTER_MODELS = [
	"meta-llama/llama-3.3-70b-instruct:free",
	"google/gemini-2.5-flash",
	"deepseek/deepseek-chat-v3-0324:free"
];
var OLLAMA_MODELS = [
	"llama3.2",
	"qwen2.5:7b",
	"deepseek-r1:8b",
	"gemma3:4b"
];
var PROVIDER_LABELS = {
	groq: "Groq API",
	gemini: "Google Gemini API",
	openrouter: "OpenRouter (Optional)",
	ollama: "Ollama (Optional)"
};
var TOOL_PERMISSION_ITEMS = [
	{
		key: "webSearch",
		label: "Web Search",
		desc: "Allow grounded web lookups"
	},
	{
		key: "browserAccess",
		label: "Browser Access",
		desc: "Allow SSRF-guarded HTTPS page reading"
	},
	{
		key: "visionAccess",
		label: "Vision Access",
		desc: "Allow attached screenshot analysis"
	},
	{
		key: "memoryAccess",
		label: "Memory Access",
		desc: "Read existing FAIZA memories"
	},
	{
		key: "fileAnalysis",
		label: "File & Code Analysis",
		desc: "Inspect pasted code/logs for issues"
	},
	{
		key: "calculator",
		label: "Precision Calculator",
		desc: "Evaluate safe math expressions"
	},
	{
		key: "deviceActions",
		label: "Device Actions (Confirmed)",
		desc: "Permitted client actions only (no shell commands)"
	}
];
function formatSourceLabel(entry) {
	if (!entry || !entry.configured) return "Not configured";
	if (entry.source === "user_encrypted") return `Saved (${entry.preview || "encrypted"})`;
	if (entry.source === "server_env") return `Server env (${entry.preview || "active"})`;
	if (entry.source === "managed_key") return "FAIZA server key pool active";
	return "Configured";
}
var UltronEngineSettingsPanel = ({ config, providers, keyStatuses, saving, onSaveConfig, onSaveKey, onTestConnection }) => {
	const [primaryProvider, setPrimaryProvider] = (0, import_react.useState)(config.primaryProvider);
	const [fallbackProvider, setFallbackProvider] = (0, import_react.useState)(config.fallbackProvider);
	const [groqModel, setGroqModel] = (0, import_react.useState)(config.groqModel || "llama-3.3-70b-versatile");
	const [geminiModel, setGeminiModel] = (0, import_react.useState)(config.geminiModel || "gemini-3.5-flash-lite");
	const [otherModel, setOtherModel] = (0, import_react.useState)(config.model || OPENROUTER_MODELS[0]);
	const [keyDrafts, setKeyDrafts] = (0, import_react.useState)({
		groq: "",
		gemini: "",
		openrouter: "",
		ollama: ""
	});
	const [keyBusy, setKeyBusy] = (0, import_react.useState)(null);
	const [testingProvider, setTestingProvider] = (0, import_react.useState)(null);
	const [testResults, setTestResults] = (0, import_react.useState)({});
	const [keyNotice, setKeyNotice] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		setPrimaryProvider(config.primaryProvider);
		setFallbackProvider(config.fallbackProvider);
		setGroqModel(config.groqModel || "llama-3.3-70b-versatile");
		setGeminiModel(config.geminiModel || "gemini-3.5-flash-lite");
		if (config.primaryProvider === "openrouter" || config.primaryProvider === "ollama") setOtherModel(config.model);
	}, [
		config.primaryProvider,
		config.fallbackProvider,
		config.groqModel,
		config.geminiModel,
		config.model
	]);
	const isDirty = primaryProvider !== config.primaryProvider || fallbackProvider !== config.fallbackProvider || groqModel !== (config.groqModel || "llama-3.3-70b-versatile") || geminiModel !== (config.geminiModel || "gemini-3.5-flash-lite") || (primaryProvider === "openrouter" || primaryProvider === "ollama") && otherModel !== config.model;
	const handlePrimaryChange = (nextPrimary) => {
		setPrimaryProvider(nextPrimary);
		if (fallbackProvider === nextPrimary) setFallbackProvider(nextPrimary === "groq" ? "gemini" : "groq");
		if (nextPrimary === "openrouter" && !OPENROUTER_MODELS.includes(otherModel)) setOtherModel(OPENROUTER_MODELS[0]);
		else if (nextPrimary === "ollama" && !OLLAMA_MODELS.includes(otherModel)) setOtherModel(OLLAMA_MODELS[0]);
	};
	const handleSaveRoutingConfig = async () => {
		await onSaveConfig({
			provider: primaryProvider,
			primaryProvider,
			fallbackProvider: fallbackProvider === primaryProvider ? "none" : fallbackProvider,
			groqModel,
			geminiModel,
			model: primaryProvider === "groq" ? groqModel : primaryProvider === "gemini" ? geminiModel : otherModel
		});
	};
	const handleKeySubmit = async (provider, clear = false) => {
		setKeyBusy(provider);
		setKeyNotice(null);
		try {
			await onSaveKey(provider, clear ? "" : keyDrafts[provider].trim());
			setKeyDrafts((prev) => ({
				...prev,
				[provider]: ""
			}));
			setTestResults((prev) => {
				const next = { ...prev };
				delete next[provider];
				return next;
			});
			setKeyNotice(clear ? `${PROVIDER_LABELS[provider]} credential cleared from the server vault.` : `${PROVIDER_LABELS[provider]} credential encrypted and saved on the server.`);
		} catch (err) {
			setKeyNotice(err instanceof Error ? err.message : "Failed to update credential.");
		} finally {
			setKeyBusy(null);
		}
	};
	const getModelForProvider = (provider) => {
		if (provider === "groq") return groqModel;
		if (provider === "gemini") return geminiModel;
		if (provider === "openrouter") return primaryProvider === "openrouter" ? otherModel : OPENROUTER_MODELS[0];
		return primaryProvider === "ollama" ? otherModel : OLLAMA_MODELS[0];
	};
	const handleTest = async (provider) => {
		setTestingProvider(provider);
		setKeyNotice(null);
		try {
			const draftKey = keyDrafts[provider].trim();
			const result = await onTestConnection({
				provider,
				model: getModelForProvider(provider),
				...draftKey ? { apiKey: draftKey } : {}
			});
			setTestResults((prev) => ({
				...prev,
				[provider]: result
			}));
		} catch (err) {
			setTestResults((prev) => ({
				...prev,
				[provider]: {
					ok: false,
					provider,
					model: getModelForProvider(provider),
					latencyMs: 0,
					testedSource: "none",
					message: err instanceof Error ? err.message : "Connection test failed."
				}
			}));
		} finally {
			setTestingProvider(null);
		}
	};
	const renderTestBadge = (provider) => {
		const res = testResults[provider];
		if (!res) return null;
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: `flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] leading-snug ${res.ok ? "border-emerald-500/35 bg-emerald-950/20 text-emerald-200" : "border-rose-500/40 bg-rose-950/25 text-rose-200"}`,
			children: [res.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-300" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0 space-y-0.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "break-words",
					children: res.message
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "font-mono text-[10px] opacity-80",
					children: [
						"Source: ",
						res.testedSource.replace("_", " "),
						res.latencyMs > 0 ? ` · ${res.latencyMs}ms` : "",
						res.statusCode ? ` · HTTP ${res.statusCode}` : "",
						typeof res.retryAfterSec === "number" ? ` · Retry-After ${res.retryAfterSec}s` : ""
					]
				})]
			})]
		});
	};
	const groqStatus = keyStatuses.find((k) => k.provider === "groq");
	const geminiStatus = keyStatuses.find((k) => k.provider === "gemini");
	const primaryModelChoices = primaryProvider === "openrouter" ? OPENROUTER_MODELS : OLLAMA_MODELS;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-red-500/25 bg-[#0C0708] p-4 sm:p-5 space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-start justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-semibold text-red-100",
								children: "OpenUltron Dual-API Provider Configuration"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-neutral-400",
								children: "Run OpenUltron with official Groq API and Google Gemini API. Streaming and automatic failover switch seamlessly if the primary provider encounters errors or rate limits."
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: saving,
							onClick: () => void handleSaveRoutingConfig(),
							className: `px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 ${isDirty ? "bg-red-600 hover:bg-red-500 text-white" : "border border-red-500/40 bg-red-950/25 text-red-100 hover:bg-red-900/40"} disabled:opacity-45`,
							children: [saving ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save Configuration" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1.5 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-medium text-neutral-200",
								children: "Primary Provider"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
								value: primaryProvider,
								disabled: saving,
								onChange: (e) => handlePrimaryChange(e.target.value),
								className: "w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "gemini",
										children: "Google Gemini API"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "groq",
										children: "Groq API"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "openrouter",
										children: "OpenRouter (Optional)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: "ollama",
										children: "Ollama (Optional)"
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1.5 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-medium text-neutral-200",
								children: "Fallback Provider"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
								value: fallbackProvider,
								disabled: saving,
								onChange: (e) => setFallbackProvider(e.target.value),
								className: "w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none",
								children: [[
									"gemini",
									"groq",
									"openrouter",
									"ollama"
								].filter((id) => id !== primaryProvider).map((id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: id,
									children: PROVIDER_LABELS[id]
								}, id)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "none",
									children: "None (Primary Only)"
								})]
							})]
						})]
					}),
					(primaryProvider === "openrouter" || primaryProvider === "ollama") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1.5 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-xs font-medium text-neutral-200",
							children: [PROVIDER_LABELS[primaryProvider], " Model"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							value: primaryModelChoices.includes(otherModel) ? otherModel : primaryModelChoices[0],
							disabled: saving,
							onChange: (e) => setOtherModel(e.target.value),
							className: "w-full sm:w-1/2 rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none",
							children: primaryModelChoices.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: m,
								children: m
							}, m))
						})]
					}),
					keyNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-amber-200 border border-amber-500/30 bg-amber-950/25 rounded-lg px-3 py-2",
						children: keyNotice
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 lg:grid-cols-2 gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-white/12 bg-[#080607] p-4 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
											className: "text-xs font-semibold text-neutral-100",
											children: "Groq API"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-neutral-400",
											children: formatSourceLabel(groqStatus)
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 ${groqStatus?.configured ? "border-emerald-500/40 bg-emerald-950/25 text-emerald-300" : "border-white/10 text-neutral-500"}`,
										children: groqStatus?.configured ? "READY" : "NOT SET"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1 block",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-neutral-300",
										children: "Groq API Key"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "password",
										autoComplete: "off",
										placeholder: "gsk_...",
										value: keyDrafts.groq,
										onChange: (e) => setKeyDrafts((prev) => ({
											...prev,
											groq: e.target.value
										})),
										className: "w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1 block",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-neutral-300",
										children: "Groq Model"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
										value: GROQ_MODELS.includes(groqModel) ? groqModel : GROQ_MODELS[0],
										disabled: saving,
										onChange: (e) => setGroqModel(e.target.value),
										className: "w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none",
										children: GROQ_MODELS.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: m,
											children: m
										}, m))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 pt-0.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !keyDrafts.groq.trim() || keyBusy === "groq",
											onClick: () => void handleKeySubmit("groq", false),
											className: "px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 transition-colors",
											children: keyBusy === "groq" ? "Saving..." : "Save Key"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: testingProvider === "groq",
											onClick: () => void handleTest("groq"),
											className: "px-3 py-1.5 rounded-lg border border-white/15 hover:border-orange-400/60 text-xs text-neutral-100 inline-flex items-center gap-1.5 disabled:opacity-45",
											children: [testingProvider === "groq" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin text-orange-300" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlugZap, { className: "w-3.5 h-3.5 text-orange-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test Connection" })]
										}),
										groqStatus?.source === "user_encrypted" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: keyBusy === "groq",
											onClick: () => void handleKeySubmit("groq", true),
											"aria-label": "Remove Groq API Key",
											className: "p-1.5 rounded-lg border border-white/15 text-neutral-300 hover:border-red-500/60 hover:text-red-300 transition-colors ml-auto",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
										})
									]
								}),
								renderTestBadge("groq")
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-white/12 bg-[#080607] p-4 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
											className: "text-xs font-semibold text-neutral-100",
											children: "Google Gemini API"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-neutral-400",
											children: formatSourceLabel(geminiStatus)
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 ${geminiStatus?.configured ? "border-emerald-500/40 bg-emerald-950/25 text-emerald-300" : "border-white/10 text-neutral-500"}`,
										children: geminiStatus?.configured ? "READY" : "NOT SET"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1 block",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-neutral-300",
										children: "Gemini API Key (optional override)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "password",
										autoComplete: "off",
										placeholder: "Leave blank to use FAIZA server key pool",
										value: keyDrafts.gemini,
										onChange: (e) => setKeyDrafts((prev) => ({
											...prev,
											gemini: e.target.value
										})),
										className: "w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1 block",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-neutral-300",
										children: "Gemini Model"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
										value: GEMINI_MODELS.includes(geminiModel) ? geminiModel : GEMINI_MODELS[0],
										disabled: saving,
										onChange: (e) => setGeminiModel(e.target.value),
										className: "w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none",
										children: GEMINI_MODELS.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: m,
											children: m
										}, m))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2 pt-0.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !keyDrafts.gemini.trim() || keyBusy === "gemini",
											onClick: () => void handleKeySubmit("gemini", false),
											className: "px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 transition-colors",
											children: keyBusy === "gemini" ? "Saving..." : "Save Key"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: testingProvider === "gemini",
											onClick: () => void handleTest("gemini"),
											className: "px-3 py-1.5 rounded-lg border border-white/15 hover:border-orange-400/60 text-xs text-neutral-100 inline-flex items-center gap-1.5 disabled:opacity-45",
											children: [testingProvider === "gemini" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin text-orange-300" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlugZap, { className: "w-3.5 h-3.5 text-orange-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test Connection" })]
										}),
										geminiStatus?.source === "user_encrypted" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: keyBusy === "gemini",
											onClick: () => void handleKeySubmit("gemini", true),
											"aria-label": "Remove Gemini API Key",
											className: "p-1.5 rounded-lg border border-white/15 text-neutral-300 hover:border-red-500/60 hover:text-red-300 transition-colors ml-auto",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
										})
									]
								}),
								renderTestBadge("gemini")
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1",
						children: providers.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `rounded-lg border px-3 py-2 text-xs space-y-0.5 ${p.configured ? "border-red-500/30 bg-red-950/15 text-neutral-100" : "border-white/10 bg-[#080607] text-neutral-400"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-medium truncate",
									children: p.label
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `font-mono text-[10px] shrink-0 ${p.configured ? "text-amber-300" : "text-neutral-500"}`,
									children: p.configured ? "ACTIVE" : "NOT SET"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] opacity-80 leading-snug",
								children: p.note
							})]
						}, p.id))
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 text-orange-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm font-semibold text-neutral-100",
							children: "Optional Backup Credentials"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-neutral-400",
						children: "All credentials are encrypted on the server and never sent back to the browser. OpenRouter and Ollama are optional backups alongside Groq and Google Gemini."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-3",
						children: ["openrouter", "ollama"].map((prov) => {
							const st = keyStatuses.find((k) => k.provider === prov);
							const label = prov === "openrouter" ? "OpenRouter API Key" : "Ollama HTTPS Endpoint URL";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "sm:w-48 shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-medium text-neutral-200",
												children: label
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-mono text-[10px] text-neutral-500",
												children: formatSourceLabel(st)
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: prov === "ollama" ? "url" : "password",
											autoComplete: "off",
											placeholder: prov === "ollama" ? "https://your-ollama-host.example" : `Paste ${label}`,
											value: keyDrafts[prov],
											onChange: (e) => setKeyDrafts((prev) => ({
												...prev,
												[prov]: e.target.value
											})),
											className: "flex-1 min-w-0 rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5 shrink-0",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: !keyDrafts[prov].trim() || keyBusy === prov,
													onClick: () => void handleKeySubmit(prov, false),
													className: "px-3 py-2 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 transition-colors",
													children: "Save"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: testingProvider === prov,
													onClick: () => void handleTest(prov),
													className: "px-2.5 py-2 rounded-lg border border-white/15 text-xs text-neutral-200 hover:border-orange-400/60 disabled:opacity-40 inline-flex items-center gap-1",
													children: [testingProvider === prov ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin text-orange-300" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlugZap, { className: "w-3.5 h-3.5 text-orange-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test" })]
												}),
												st?.source === "user_encrypted" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: keyBusy === prov,
													onClick: () => void handleKeySubmit(prov, true),
													"aria-label": `Remove ${label}`,
													className: "p-2 rounded-lg border border-white/15 text-neutral-300 hover:border-red-500/60 hover:text-red-300 transition-colors",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
												})
											]
										})
									]
								}), renderTestBadge(prov)]
							}, prov);
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-sm font-semibold text-neutral-100",
						children: "Neural Orb, Visual Style & Voice"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "space-y-1.5 block",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-neutral-300",
									children: "Visual Style"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: config.visualStyle,
									disabled: saving,
									onChange: (e) => void onSaveConfig({ visualStyle: e.target.value }),
									className: "w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "hybrid",
											children: "Orb + Character"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "orb",
											children: "Neural Orb Only"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "character",
											children: "Ultron Character Only"
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "space-y-1.5 block",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-neutral-300",
									children: "Orb Color"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
									value: config.orbColor,
									disabled: saving,
									onChange: (e) => void onSaveConfig({ orbColor: e.target.value }),
									className: "w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100",
									children: Object.entries(ULTRON_ORB_PALETTES).map(([id, pal]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: id,
										children: pal.label
									}, id))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "space-y-1.5 block",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-neutral-300",
									children: "Voice Persona"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
									value: config.voiceId,
									disabled: saving,
									onChange: (e) => void onSaveConfig({ voiceId: e.target.value }),
									className: "w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100",
									children: [
										"Charon",
										"Fenrir",
										"Kore",
										"Zephyr",
										"Puck"
									].map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
										value: v,
										children: v
									}, v))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "space-y-1.5 block",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex justify-between text-xs text-neutral-300",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Speed" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-orange-300",
										children: [config.voiceRate.toFixed(2), "x"]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "range",
									min: .7,
									max: 1.4,
									step: .02,
									value: config.voiceRate,
									onChange: (e) => void onSaveConfig({ voiceRate: Number(e.target.value) }),
									className: "w-full accent-red-500 mt-1"
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap gap-4 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: config.orbAnimationEnabled,
								onChange: (e) => void onSaveConfig({ orbAnimationEnabled: e.target.checked }),
								className: "accent-red-500 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Orb Animation Enabled" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: config.autoSpeak,
								onChange: (e) => void onSaveConfig({ autoSpeak: e.target.checked }),
								className: "accent-red-500 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Auto-Speak Responses" })]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm font-semibold text-neutral-100",
							children: "Agent Limits & Tool Permissions"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1.5 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-xs text-neutral-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Max Parallel Agents" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-red-300",
									children: config.maxAgents
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: 1,
								max: 8,
								value: config.maxAgents,
								onChange: (e) => void onSaveConfig({ maxAgents: Number(e.target.value) }),
								className: "w-full accent-red-500"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1.5 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-xs text-neutral-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Max Agent Iterations" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-red-300",
									children: config.maxIterations
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: 1,
								max: 6,
								value: config.maxIterations,
								onChange: (e) => void onSaveConfig({ maxIterations: Number(e.target.value) }),
								className: "w-full accent-red-500"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap gap-5 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: config.autonomousMode,
								onChange: (e) => void onSaveConfig({ autonomousMode: e.target.checked }),
								className: "accent-red-500 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Autonomous Multi-Agent Routing" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: config.requireConfirmation,
								onChange: (e) => void onSaveConfig({ requireConfirmation: e.target.checked }),
								className: "accent-red-500 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Require Confirmation for External/Device Tools" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10",
						children: TOOL_PERMISSION_ITEMS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex items-start gap-2.5 rounded-lg border border-white/10 bg-[#080607] px-3 py-2.5 cursor-pointer hover:border-red-500/35",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: config.toolPermissions[item.key],
								onChange: (e) => void onSaveConfig({ toolPermissions: {
									...config.toolPermissions,
									[item.key]: e.target.checked
								} }),
								className: "accent-red-500 mt-0.5 rounded"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xs leading-snug",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block font-medium text-neutral-100",
									children: item.label
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block text-[11px] text-neutral-400",
									children: item.desc
								})]
							})]
						}, item.key))
					})
				]
			})
		]
	});
};
// src/services/ultron/ultronClient.ts
async function getAuthHeaders() {
	const user = auth.currentUser;
	if (!user) throw new Error("Please sign in to use FAIZA Ultron Mode.");
	return {
		"Content-Type": "application/json",
		Authorization: `Bearer ${await user.getIdToken()}`,
		...getDeviceHeaders(user.uid)
	};
}
var ultronClient = {
	async getStatus() {
		const res = await fetch(resolveApiUrl("/api/ultron/status"), { headers: await getAuthHeaders() });
		if (!res.ok) {
			const err = await res.json().catch(() => ({}));
			throw new Error(err.error || "Failed to load Ultron Mode status.");
		}
		return await res.json();
	},
	async saveConfig(patch) {
		const res = await fetch(resolveApiUrl("/api/ultron/config"), {
			method: "PUT",
			headers: await getAuthHeaders(),
			body: JSON.stringify(patch)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.config) throw new Error(data.error || "Failed to save Ultron settings.");
		return data.config;
	},
	async saveProviderKey(provider, apiKey) {
		const res = await fetch(resolveApiUrl("/api/ultron/keys"), {
			method: "PUT",
			headers: await getAuthHeaders(),
			body: JSON.stringify({
				provider,
				apiKey
			})
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.keyStatuses || !data.providers) throw new Error(data.error || "Failed to update provider key.");
		return {
			keyStatuses: data.keyStatuses,
			providers: data.providers
		};
	},
	async testProviderConnection(params) {
		const res = await fetch(resolveApiUrl("/api/ultron/providers/test"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Connection test request failed.");
		return data;
	},
	async getAuditLogs(limit = 25) {
		const res = await fetch(resolveApiUrl(`/api/ultron/audit?limit=${encodeURIComponent(String(limit))}`), { headers: await getAuthHeaders() });
		if (!res.ok) return [];
		return (await res.json().catch(() => ({}))).entries || [];
	},
	async executeTool(params) {
		const data = await (await fetch(resolveApiUrl("/api/ultron/tools/execute"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		})).json().catch(() => ({}));
		if (!data.auditEntry) throw new Error(data.error || data.summary || "Tool execution failed.");
		return {
			ok: Boolean(data.ok),
			requiresConfirmation: data.requiresConfirmation,
			blocked: data.blocked,
			summary: data.summary || data.error || "",
			data: data.data,
			error: data.error,
			auditEntry: data.auditEntry
		};
	},
	async streamRun(params) {
		const res = await fetch(resolveApiUrl("/api/ultron/run"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({
				prompt: params.prompt,
				mode: params.mode || "auto",
				imageDataUrl: params.imageDataUrl,
				conversationContext: params.conversationContext
			}),
			signal: params.signal
		});
		if (!res.ok) {
			const errData = await res.json().catch(() => ({}));
			throw new Error(errData.error || `Ultron request failed (${res.status}).`);
		}
		if (!res.body) throw new Error("Streaming response body unavailable.");
		const reader = res.body.getReader();
		const decoder = new TextDecoder();
		let buffer = "";
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			const blocks = buffer.split("\n\n");
			buffer = blocks.pop() || "";
			for (const block of blocks) {
				const lines = block.split("\n");
				for (const line of lines) {
					if (!line.startsWith("data:")) continue;
					const jsonText = line.slice(5).trim();
					if (!jsonText) continue;
					try {
						const event = JSON.parse(jsonText);
						params.onEvent(event);
					} catch {}
				}
			}
		}
	},
	async cancelRun(runId) {
		const res = await fetch(resolveApiUrl(`/api/ultron/runs/${encodeURIComponent(runId)}/cancel`), {
			method: "POST",
			headers: await getAuthHeaders()
		});
		if (!res.ok) return false;
		const data = await res.json().catch(() => ({}));
		return Boolean(data.cancelled);
	},
	async confirmTool(runId, confirmationId, approved) {
		const res = await fetch(resolveApiUrl(`/api/ultron/runs/${encodeURIComponent(runId)}/confirm`), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({
				confirmationId,
				approved
			})
		});
		if (!res.ok) return false;
		const data = await res.json().catch(() => ({}));
		return Boolean(data.resolved);
	}
};
// src/pages/Ultron/UltronModePage.tsx
var MOOD_SHORTCUTS = [
	{
		id: "normal",
		label: "Normal"
	},
	{
		id: "savage",
		label: "Savage"
	},
	{
		id: "islamic",
		label: "Islamic"
	},
	{
		id: "business",
		label: "Business"
	},
	{
		id: "cute",
		label: "Cute"
	},
	{
		id: "ultron",
		label: "Ultron"
	}
];
var AGENT_STATUS_CLASS = {
	pending: "border-white/10 text-neutral-400 bg-white/[0.02]",
	queued: "border-amber-500/30 text-amber-200 bg-amber-950/20",
	running: "border-red-500/50 text-red-100 bg-red-950/30",
	waiting_confirm: "border-orange-400/55 text-orange-100 bg-orange-950/30",
	completed: "border-emerald-500/40 text-emerald-200 bg-emerald-950/20",
	failed: "border-rose-500/45 text-rose-200 bg-rose-950/25",
	cancelled: "border-zinc-500/35 text-zinc-300 bg-zinc-900/40"
};
var AUDIT_STATUS_CLASS = {
	ALLOWED: "text-sky-300 border-sky-500/30 bg-sky-950/20",
	EXECUTED: "text-emerald-300 border-emerald-500/30 bg-emerald-950/20",
	PENDING_CONFIRM: "text-amber-300 border-amber-500/35 bg-amber-950/20",
	BLOCKED: "text-rose-300 border-rose-500/35 bg-rose-950/25",
	FAILED: "text-red-300 border-red-500/35 bg-red-950/25",
	STOPPED: "text-zinc-300 border-zinc-500/35 bg-zinc-900/40"
};
var QUICK_PROMPTS = [
	"Analyze this architecture and break down security & scalability risks",
	"Research the latest open-source LLM routing strategies and summarize pros/cons",
	"Check my FAIZA memories for recent projects and suggest next action steps",
	"Calculate (1250 * 1.18) + (480 / 6) and explain the breakdown"
];
function getToolIcon(toolId) {
	switch (toolId) {
		case "web_search": return Search;
		case "browser_fetch": return Globe;
		case "calculator": return Calculator;
		case "file_analysis": return FileCode2;
		case "screenshot_analysis": return Camera;
		case "memory_lookup": return Database;
		case "device_action": return Smartphone;
		default: return Wrench;
	}
}
var UltronModePage = () => {
	const { avatarMode, setAvatarMode, setActivePage, ultronSettings, updateUltronSettings, resetUltronSettings, setUltronFullscreenOpen, preferences, messages } = useFaiza();
	const [tab, setTab] = (0, import_react.useState)("COMMAND");
	const [status, setStatus] = (0, import_react.useState)(null);
	const [loadingStatus, setLoadingStatus] = (0, import_react.useState)(true);
	const [statusError, setStatusError] = (0, import_react.useState)(null);
	const [savingConfig, setSavingConfig] = (0, import_react.useState)(false);
	const [saveNotice, setSaveNotice] = (0, import_react.useState)(null);
	const [prompt, setPrompt] = (0, import_react.useState)("");
	const [runMode, setRunMode] = (0, import_react.useState)("auto");
	const [orbState, setOrbState] = (0, import_react.useState)("IDLE");
	const [orbDetail, setOrbDetail] = (0, import_react.useState)("");
	const [isRunning, setIsRunning] = (0, import_react.useState)(false);
	const [activeRunId, setActiveRunId] = (0, import_react.useState)(null);
	const [subtasks, setSubtasks] = (0, import_react.useState)([]);
	const [streamedText, setStreamedText] = (0, import_react.useState)("");
	const [runError, setRunError] = (0, import_react.useState)(null);
	const [lastRun, setLastRun] = (0, import_react.useState)(null);
	const [pendingConfirm, setPendingConfirm] = (0, import_react.useState)(null);
	const [usageStats, setUsageStats] = (0, import_react.useState)(null);
	const [attachedImage, setAttachedImage] = (0, import_react.useState)(null);
	const [isRecording, setIsRecording] = (0, import_react.useState)(false);
	const [isSpeaking, setIsSpeaking] = (0, import_react.useState)(false);
	const [audioLevel, setAudioLevel] = (0, import_react.useState)(0);
	const recognitionRef = (0, import_react.useRef)(null);
	const runAbortRef = (0, import_react.useRef)(null);
	const fileInputRef = (0, import_react.useRef)(null);
	const autoSpokeRunRef = (0, import_react.useRef)(null);
	const [selectedTool, setSelectedTool] = (0, import_react.useState)("calculator");
	const [toolInputPrimary, setToolInputPrimary] = (0, import_react.useState)("");
	const [toolInputSecondary, setToolInputSecondary] = (0, import_react.useState)("");
	const [toolRunning, setToolRunning] = (0, import_react.useState)(false);
	const [toolResult, setToolResult] = (0, import_react.useState)(null);
	const [auditLogs, setAuditLogs] = (0, import_react.useState)([]);
	const config = status?.config || DEFAULT_ULTRON_MODE_CONFIG;
	const loadStatus = (0, import_react.useCallback)(async () => {
		setLoadingStatus(true);
		setStatusError(null);
		try {
			const res = await ultronClient.getStatus();
			setStatus(res);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Unable to load Ultron engine status.");
		} finally {
			setLoadingStatus(false);
		}
	}, []);
	const loadAuditLogs = (0, import_react.useCallback)(async () => {
		const entries = await ultronClient.getAuditLogs(30);
		setAuditLogs(entries);
	}, []);
	(0, import_react.useEffect)(() => {
		loadStatus();
		loadAuditLogs();
		if (avatarMode !== "ultron") setAvatarMode("ultron");
		return () => {
			recognitionRef.current?.abort();
			runAbortRef.current?.abort();
			faizaVoicePlayer.stop();
		};
	}, []);
	const handleSaveConfig = async (patch) => {
		setSavingConfig(true);
		setSaveNotice(null);
		try {
			const updated = await ultronClient.saveConfig(patch);
			setStatus((prev) => prev ? {
				...prev,
				config: updated
			} : prev);
			setSaveNotice("Ultron engine settings saved.");
		} catch (err) {
			setSaveNotice(err instanceof Error ? err.message : "Could not save settings.");
		} finally {
			setSavingConfig(false);
		}
	};
	const handleSaveKey = async (provider, apiKey) => {
		const updated = await ultronClient.saveProviderKey(provider, apiKey);
		setStatus((prev) => prev ? {
			...prev,
			keyStatuses: updated.keyStatuses,
			providers: updated.providers
		} : prev);
	};
	const handleTestConnection = async (params) => {
		return ultronClient.testProviderConnection(params);
	};
	const handleSwitchMood = (mood) => {
		faizaVoicePlayer.stop();
		setIsSpeaking(false);
		if (mood === "ultron") {
			setAvatarMode("ultron");
			return;
		}
		if (mood === "savage") {
			setAvatarMode("savage");
			setActivePage("hud");
			return;
		}
		if (mood === "islamic") {
			setAvatarMode("islamic");
			setActivePage("hud");
			return;
		}
		if (mood === "business") {
			setAvatarMode("businessman");
			setActivePage("hud");
			return;
		}
		if (mood === "cute") {
			setAvatarMode("girlfriend");
			setActivePage("hud");
			return;
		}
		setAvatarMode("human_hologram");
		setActivePage("hud");
	};
	const speakResponse = (0, import_react.useCallback)((text) => {
		const clean = text.trim();
		if (!clean) return;
		faizaVoicePlayer.unlockAudio();
		setIsSpeaking(true);
		setOrbState("SPEAKING");
		setOrbDetail("Voice output active");
		faizaVoicePlayer.speak({
			text: clean,
			voiceId: config.voiceId,
			speed: config.voiceRate,
			styleOverride: "Calm, intelligent, precise futuristic AI voice with confident, crisp articulation.",
			onStart: () => {
				setIsSpeaking(true);
				setOrbState("SPEAKING");
			},
			onLevel: (lvl) => setAudioLevel(lvl),
			onEnd: () => {
				setIsSpeaking(false);
				setAudioLevel(0);
				setOrbState((curr) => curr === "SPEAKING" ? "SUCCESS" : curr);
				setOrbDetail("");
			},
			onError: () => {
				setIsSpeaking(false);
				setAudioLevel(0);
				setOrbState("IDLE");
			}
		});
	}, [config.voiceId, config.voiceRate]);
	const handleStopSpeaking = () => {
		faizaVoicePlayer.stop((lvl) => setAudioLevel(lvl));
		setIsSpeaking(false);
		setOrbState("IDLE");
		setOrbDetail("");
	};
	const handleToggleVoiceInput = async () => {
		if (isRecording) {
			recognitionRef.current?.stop();
			setIsRecording(false);
			return;
		}
		faizaVoicePlayer.stop();
		setIsSpeaking(false);
		setRunError(null);
		setIsRecording(true);
		setOrbState("LISTENING");
		setOrbDetail("Listening for command...");
		const session = await startVoiceCapture({
			onInterim: (text) => setPrompt(text),
			onTranscribingStart: () => {
				setOrbState("THINKING");
				setOrbDetail("Transcribing speech...");
			},
			onTranscribingEnd: () => {
				setOrbDetail("");
			},
			onLevel: (lvl) => setAudioLevel(lvl),
			onFinal: (text) => {
				setPrompt(text);
				setIsRecording(false);
				setAudioLevel(0);
				setOrbState("IDLE");
			},
			onError: (msg) => {
				setRunError(msg);
				setIsRecording(false);
				setAudioLevel(0);
				setOrbState("ERROR");
				setOrbDetail(msg);
			},
			onEnd: () => {
				setIsRecording(false);
				setAudioLevel(0);
			}
		});
		recognitionRef.current = session;
	};
	const handleImagePicked = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (file.size > 4194304) {
			setRunError("Screenshot must be under 4 MB.");
			return;
		}
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") {
				setAttachedImage({
					name: file.name,
					dataUrl: reader.result
				});
				setRunError(null);
			}
		};
		reader.readAsDataURL(file);
		e.target.value = "";
	};
	const conversationSnippet = (0, import_react.useMemo)(() => {
		const recent = messages.slice(-4);
		if (recent.length === 0) return "";
		return recent.map((m) => `${m.role === "user" ? "User" : "FAIZA"}: ${m.content.slice(0, 260)}`).join("\n");
	}, [messages]);
	const handleRunCommand = async (overridePrompt) => {
		const text = (overridePrompt ?? prompt).trim();
		if (!text || isRunning) return;
		faizaVoicePlayer.stop();
		setIsSpeaking(false);
		if (config.autoSpeak) faizaVoicePlayer.unlockAudio();
		setRunError(null);
		setStreamedText("");
		setSubtasks([]);
		setLastRun(null);
		setPendingConfirm(null);
		setUsageStats(null);
		setIsRunning(true);
		setOrbState("THINKING");
		setOrbDetail("Planning via OmniRoute...");
		const ac = new AbortController();
		runAbortRef.current = ac;
		let finalReplyBuffer = "";
		let receivedRunId = "";
		try {
			await ultronClient.streamRun({
				prompt: text,
				mode: runMode,
				imageDataUrl: attachedImage?.dataUrl,
				conversationContext: conversationSnippet,
				signal: ac.signal,
				onEvent: (event) => {
					switch (event.type) {
						case "run_started":
							receivedRunId = event.runId;
							setActiveRunId(event.runId);
							break;
						case "orb_state":
							setOrbState(event.state);
							setOrbDetail(event.detail || "");
							break;
						case "plan_ready":
							setSubtasks(event.subtasks);
							break;
						case "agent_update":
							setSubtasks((prev) => {
								const idx = prev.findIndex((s) => s.id === event.subtask.id);
								if (idx === -1) return [...prev, event.subtask];
								const next = [...prev];
								next[idx] = event.subtask;
								return next;
							});
							break;
						case "tool_event":
							setAuditLogs((prev) => [event.entry, ...prev].slice(0, 30));
							break;
						case "confirm_required":
							setPendingConfirm(event.confirmation);
							setOrbState("EXECUTING");
							setOrbDetail("Awaiting user confirmation");
							break;
						case "token":
							finalReplyBuffer += event.delta;
							setStreamedText((prev) => prev + event.delta);
							break;
						case "usage":
							setUsageStats({
								provider: event.provider,
								model: event.model,
								totalTokens: event.totalTokens
							});
							break;
						case "done":
							setLastRun(event.run);
							setSubtasks(event.run.subtasks);
							setStreamedText(event.run.finalAnswer || finalReplyBuffer);
							setPendingConfirm(null);
							if (event.run.status === "cancelled") {
								setOrbState("IDLE");
								setOrbDetail("Run cancelled");
							} else if (event.run.status === "failed") {
								setOrbState("ERROR");
								setOrbDetail(event.run.error || "Run failed");
							} else {
								setOrbState("SUCCESS");
								setOrbDetail(`${event.run.providerUsed?.toUpperCase() || "OMNIROUTE"} · ${event.run.totalTokens} tokens`);
								if (config.autoSpeak && event.run.finalAnswer && autoSpokeRunRef.current !== event.run.runId) {
									autoSpokeRunRef.current = event.run.runId;
									speakResponse(event.run.finalAnswer);
								}
							}
							break;
						case "error":
							setRunError(event.message);
							setOrbState("ERROR");
							setOrbDetail(event.message);
					}
				}
			});
		} catch (err) {
			if (err?.name === "AbortError") {
				setOrbState("IDLE");
				setOrbDetail("Stopped by user");
			} else {
				const msg = err instanceof Error ? err.message : "Ultron execution failed.";
				setRunError(msg);
				setOrbState("ERROR");
				setOrbDetail(msg);
			}
		} finally {
			setIsRunning(false);
			runAbortRef.current = null;
			if (receivedRunId) setActiveRunId(null);
			loadAuditLogs();
		}
	};
	const handleCancelRun = async () => {
		if (activeRunId) await ultronClient.cancelRun(activeRunId);
		runAbortRef.current?.abort();
		setIsRunning(false);
		setPendingConfirm(null);
		setOrbState("IDLE");
		setOrbDetail("Cancelled");
	};
	const handleConfirmDecision = async (approved) => {
		if (!pendingConfirm) return;
		await ultronClient.confirmTool(pendingConfirm.runId, pendingConfirm.confirmationId, approved);
		setPendingConfirm(null);
	};
	const handleRunManualTool = async (confirmed = false) => {
		setToolRunning(true);
		setToolResult(null);
		try {
			const input = {};
			if (selectedTool === "calculator") input.expression = toolInputPrimary;
			else if (selectedTool === "web_search") input.query = toolInputPrimary;
			else if (selectedTool === "browser_fetch") input.url = toolInputPrimary;
			else if (selectedTool === "file_analysis") {
				input.content = toolInputPrimary;
				input.filename = toolInputSecondary || "snippet.txt";
			} else if (selectedTool === "memory_lookup") input.query = toolInputPrimary;
			else if (selectedTool === "device_action") {
				input.action = toolInputPrimary || "open_settings";
				input.target = toolInputSecondary;
			} else if (selectedTool === "screenshot_analysis") {
				input.imageDataUrl = attachedImage?.dataUrl || "";
				input.prompt = toolInputPrimary || "Analyze this screenshot carefully.";
			}
			const res = await ultronClient.executeTool({
				toolId: selectedTool,
				input,
				confirmed
			});
			setToolResult({
				ok: res.ok,
				requiresConfirmation: res.requiresConfirmation,
				blocked: res.blocked,
				summary: res.summary,
				data: res.data
			});
			setAuditLogs((prev) => [res.auditEntry, ...prev].slice(0, 30));
		} catch (err) {
			setToolResult({
				ok: false,
				summary: err instanceof Error ? err.message : "Tool execution error."
			});
		} finally {
			setToolRunning(false);
		}
	};
	const agentCatalog = status?.agents || [];
	const toolCatalog = status?.tools || [];
	const activeToolDef = toolCatalog.find((t) => t.id === selectedTool);
	const subtaskByAgent = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (const s of subtasks) map.set(s.agentId, s);
		return map;
	}, [subtasks]);
	const mappedCharacterState = orbState === "RESEARCHING" || orbState === "EXECUTING" ? "THINKING" : orbState;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col min-h-0 bg-[#070506] text-neutral-100 overflow-hidden",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "shrink-0 border-b border-red-500/25 bg-[#0A0607]/95 backdrop-blur-md px-3 sm:px-5 py-3 space-y-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-8 h-8 rounded-lg border border-red-500/50 bg-red-950/35 flex items-center justify-center shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cpu, { className: "w-4 h-4 text-red-400" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "font-display text-sm sm:text-base font-semibold tracking-wide text-red-50 truncate",
								children: "FAIZA ULTRON MODE"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-neutral-400 truncate",
								children: "OmniRoute · 8-Agent Orchestrator · Reactive Neural Orb"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-1.5 flex-wrap",
						children: MOOD_SHORTCUTS.map((m) => {
							const active = m.id === "ultron";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => handleSwitchMood(m.id),
								className: `px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${active ? "border-red-500/80 bg-red-600/25 text-red-100" : "border-white/10 bg-white/[0.03] text-neutral-400 hover:text-neutral-100 hover:border-white/25"}`,
								children: m.label
							}, m.id);
						})
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2 flex-wrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-1.5",
						children: [
							{
								id: "COMMAND",
								label: "Command",
								icon: Activity
							},
							{
								id: "TOOLS",
								label: "Tools & Audit",
								icon: Wrench
							},
							{
								id: "SETTINGS",
								label: "Settings",
								icon: Settings
							}
						].map((item) => {
							const Icon = item.icon;
							const active = tab === item.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setTab(item.id),
								className: `px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${active ? "border-red-500/70 bg-red-950/35 text-red-100" : "border-transparent text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.label })]
							}, item.id);
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setUltronFullscreenOpen(true),
							className: "px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-neutral-300 hover:border-red-500/45 hover:text-red-100 inline-flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Fullscreen" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								loadStatus();
								loadAuditLogs();
							},
							"aria-label": "Refresh Ultron status",
							className: "p-1.5 rounded-lg border border-white/10 text-neutral-300 hover:border-red-500/45",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${loadingStatus ? "animate-spin" : ""}` })
						})]
					})]
				})]
			}),
			statusError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "shrink-0 mx-4 mt-3 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200 flex items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusError }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => void loadStatus(),
					className: "underline hover:text-white shrink-0",
					children: "Retry"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 min-h-0 faiza-mobile-scroll p-3 sm:p-5 pb-[max(5.5rem,env(safe-area-inset-bottom))] space-y-5",
				children: [
					tab === "COMMAND" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "xl:col-span-7 space-y-4 min-w-0",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "relative rounded-2xl border border-red-500/25 p-4 sm:p-5 overflow-hidden",
									style: { background: "radial-gradient(circle at 50% 35%, rgba(127, 29, 29, 0.24) 0%, rgba(10, 6, 7, 0.96) 72%)" },
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 mb-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono text-[10px] tracking-[0.16em] uppercase text-orange-300 truncate",
											children: [
												config.primaryProvider.toUpperCase(),
												" · ",
												config.model,
												config.fallbackProvider !== "none" ? ` → FALLBACK ${config.fallbackProvider.toUpperCase()}` : ""
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex items-center gap-1",
											children: [
												"hybrid",
												"orb",
												"character"
											].map((styleId) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => void handleSaveConfig({ visualStyle: styleId }),
												className: `px-2 py-0.5 rounded text-[10px] font-mono uppercase border transition-colors ${config.visualStyle === styleId ? "border-red-500/70 bg-red-600/25 text-red-100" : "border-white/10 text-neutral-400 hover:text-neutral-200"}`,
												children: styleId === "hybrid" ? "Both" : styleId
											}, styleId))
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: `flex flex-col sm:flex-row items-center justify-center gap-4 ${config.visualStyle === "hybrid" ? "min-h-[250px]" : "min-h-[235px]"}`,
										children: [(config.visualStyle === "orb" || config.visualStyle === "hybrid") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UltronNeuralOrb, {
											state: orbState,
											audioLevel,
											colorPreset: config.orbColor,
											animationEnabled: config.orbAnimationEnabled,
											sizePx: config.visualStyle === "hybrid" ? 196 : 230,
											sublabel: orbDetail || "Tap orb to toggle voice capture",
											onClick: () => void handleToggleVoiceInput()
										}), (config.visualStyle === "character" || config.visualStyle === "hybrid") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "w-full max-w-[230px] flex items-center justify-center",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UltronCharacter, {
												state: mappedCharacterState === "SUCCESS" || mappedCharacterState === "ERROR" ? "IDLE" : mappedCharacterState === "LISTENING" ? "LISTENING" : mappedCharacterState === "SPEAKING" ? "SPEAKING" : mappedCharacterState === "THINKING" ? "THINKING" : "IDLE",
												audioLevel,
												isStreaming: isRunning,
												isSpeaking,
												hasError: orbState === "ERROR",
												successActive: orbState === "SUCCESS",
												settings: ultronSettings,
												animationIntensity: preferences.animationIntensity,
												heightCss: config.visualStyle === "hybrid" ? "230px" : "290px",
												compactPreview: true,
												showStatus: false,
												onClick: () => void handleToggleVoiceInput()
											})
										})]
									})]
								}),
								pendingConfirm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "rounded-xl border border-amber-400/55 bg-amber-950/25 p-4 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-5 h-5 text-amber-300 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0 space-y-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
													className: "text-sm font-semibold text-amber-100",
													children: "Tool Confirmation Required"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-xs text-amber-100/85",
													children: [
														"Agent ",
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
															className: "uppercase",
															children: pendingConfirm.agentId
														}),
														" wants to execute ",
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: pendingConfirm.toolId }),
														"."
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-amber-200/80 break-words",
													children: pendingConfirm.reason
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
													className: "mt-1 rounded-lg bg-black/45 border border-amber-500/20 p-2 text-[11px] font-mono text-neutral-200 overflow-x-auto",
													children: pendingConfirm.inputPreview
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 justify-end",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleConfirmDecision(false),
											className: "px-3 py-1.5 rounded-lg border border-white/15 text-xs text-neutral-200 hover:bg-white/10",
											children: "Deny"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleConfirmDecision(true),
											className: "px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold",
											children: "Approve & Run"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "rounded-2xl border border-white/12 bg-[#0C0708] p-3.5 sm:p-4 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "flex items-center gap-1.5",
												children: [
													{
														id: "auto",
														label: "Auto"
													},
													{
														id: "single",
														label: "Single"
													},
													{
														id: "multi_agent",
														label: "Multi-Agent"
													}
												].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setRunMode(m.id),
													className: `px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${runMode === m.id ? "border-red-500/70 bg-red-950/35 text-red-100" : "border-white/10 text-neutral-400 hover:text-neutral-100"}`,
													children: m.label
												}, m.id))
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														ref: fileInputRef,
														type: "file",
														accept: "image/png,image/jpeg,image/webp",
														onChange: handleImagePicked,
														className: "hidden"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => fileInputRef.current?.click(),
														className: "px-2.5 py-1 rounded-lg border border-white/10 text-[11px] text-neutral-300 hover:border-red-500/45 inline-flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Vision" })]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => void handleToggleVoiceInput(),
														className: `px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-colors ${isRecording ? "border-red-500 bg-red-600/30 text-white" : "border-white/10 text-neutral-300 hover:border-red-500/45"}`,
														children: [isRecording ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isRecording ? "Stop Mic" : "Voice" })]
													})
												]
											})]
										}),
										attachedImage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-950/15 px-3 py-1.5 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1.5 text-red-100 truncate",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5 text-orange-300 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "truncate",
													children: ["Attached: ", attachedImage.name]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setAttachedImage(null),
												"aria-label": "Remove attached image",
												className: "text-neutral-400 hover:text-white",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											rows: 3,
											value: prompt,
											onChange: (e) => setPrompt(e.target.value),
											onKeyDown: (e) => {
												if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
													e.preventDefault();
													handleRunCommand();
												}
											},
											placeholder: "Give Ultron a command, research task, code review, or vision question... (Ctrl+Enter to run)",
											className: "w-full resize-none rounded-xl border border-white/12 bg-[#070506] px-3 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "flex flex-wrap gap-1.5",
												children: QUICK_PROMPTS.slice(0, 2).map((qp, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setPrompt(qp),
													className: "text-[11px] text-neutral-400 hover:text-red-200 border border-white/10 hover:border-red-500/40 rounded-lg px-2 py-1 truncate max-w-[230px]",
													children: qp
												}, idx))
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2 ml-auto",
												children: [isSpeaking && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: handleStopSpeaking,
													className: "px-3 py-2 rounded-xl border border-orange-400/50 text-xs text-orange-200 inline-flex items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mute" })]
												}), isRunning ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => void handleCancelRun(),
													className: "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-3.5 h-3.5 fill-current" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Stop" })]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: !prompt.trim(),
													onClick: () => void handleRunCommand(),
													className: "px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Execute" })]
												})]
											})]
										})
									]
								}),
								(runError || streamedText || isRunning) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "rounded-2xl border border-white/12 bg-[#0C0708] p-4 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 flex-wrap",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bot, { className: "w-4 h-4 text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
													className: "text-xs font-semibold tracking-wider uppercase text-red-100",
													children: "Ultron Synthesis Output"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2",
												children: [usageStats && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-mono text-[10px] text-orange-300",
													children: [
														usageStats.provider.toUpperCase(),
														" · ",
														usageStats.totalTokens,
														" tokens"
													]
												}), streamedText && !isRunning && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => isSpeaking ? handleStopSpeaking() : speakResponse(streamedText),
													className: "px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-neutral-200 hover:border-red-500/50 inline-flex items-center gap-1",
													children: isSpeaking ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Stop Audio" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speak" })] })
												})]
											})]
										}),
										runError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200",
											children: runError
										}),
										isRunning && !streamedText && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 text-xs text-neutral-400 py-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: orbDetail || "Agents collaborating..." })]
										}),
										streamedText && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											dir: "auto",
											className: "prose prose-invert prose-sm max-w-none text-neutral-100 leading-relaxed prose-pre:bg-[#060405] prose-pre:border prose-pre:border-white/10",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Markdown, {
												remarkPlugins: [remarkGfm],
												children: streamedText
											})
										}),
										lastRun && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "pt-2 border-t border-white/10 flex flex-wrap gap-3 text-[11px] font-mono text-neutral-400",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Mode: ", lastRun.mode] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Iterations: ", lastRun.iterationsUsed] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Status: ", lastRun.status] }),
												lastRun.modelUsed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Model: ", lastRun.modelUsed] })
											]
										})
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
							className: "xl:col-span-5 space-y-4 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "rounded-2xl border border-white/12 bg-[#0C0708] p-4 space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "text-sm font-semibold text-neutral-100",
										children: [
											"Specialized Agent Team (",
											agentCatalog.length || 8,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[11px] text-neutral-400",
										children: [
											"Max ",
											config.maxAgents,
											" parallel · ",
											config.maxIterations,
											" iteration cap"
										]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-[10px] text-red-300",
										children: [
											subtasks.filter((s) => s.status === "completed").length,
											"/",
											subtasks.length || 8,
											" DONE"
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
									children: agentCatalog.map((agent) => {
										const st = subtaskByAgent.get(agent.id);
										const statusKey = st?.status || "pending";
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `rounded-xl border p-3 space-y-1.5 transition-colors ${AGENT_STATUS_CLASS[statusKey]}`,
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-semibold truncate",
														style: { color: agent.accentHex },
														children: agent.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-mono text-[9px] uppercase shrink-0",
														children: statusKey === "running" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-2.5 h-2.5 animate-spin" }), "RUN"]
														}) : statusKey === "completed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-0.5 text-emerald-300",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-2.5 h-2.5" }), "OK"]
														}) : statusKey === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "inline-flex items-center gap-0.5 text-rose-300",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "w-2.5 h-2.5" }), "ERR"]
														}) : statusKey
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-400 leading-snug line-clamp-2",
													children: st?.title || agent.description
												}),
												st && (st.provider || st.latencyMs) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "font-mono text-[10px] text-neutral-500",
													children: [
														st.provider?.toUpperCase(),
														st.latencyMs ? ` · ${st.latencyMs}ms` : "",
														st.tokens ? ` · ${st.tokens}t` : ""
													]
												}),
												st?.output && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-200 line-clamp-3 border-t border-white/10 pt-1.5 mt-1",
													children: st.output
												}),
												st?.error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-rose-300 line-clamp-2",
													children: st.error
												})
											]
										}, agent.id);
									})
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "rounded-2xl border border-white/12 bg-[#0C0708] p-4 space-y-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-xs font-semibold uppercase tracking-wider text-neutral-300",
										children: "Recent Tool Activity"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setTab("TOOLS"),
										className: "text-[11px] text-orange-300 hover:underline",
										children: "Open Tools →"
									})]
								}), auditLogs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-neutral-500",
									children: "No tool executions logged yet."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "space-y-1.5 max-h-52 overflow-y-auto pr-1",
									children: auditLogs.slice(0, 6).map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-[#080506] px-2.5 py-2 text-[11px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-mono text-neutral-200 truncate",
												children: entry.toolId
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-neutral-400 truncate",
												children: entry.summary
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `font-mono text-[9px] px-1.5 py-0.5 rounded border shrink-0 ${AUDIT_STATUS_CLASS[entry.status]}`,
											children: entry.status
										})]
									}, entry.id))
								})]
							})]
						})]
					}),
					tab === "TOOLS" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							className: "lg:col-span-7 rounded-2xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "text-sm font-semibold text-neutral-100",
										children: "Allowlisted Secure Tool Runner"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-neutral-400",
										children: "Every execution checks user permissions, validates inputs, applies network protections, and writes an audit record."
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-2 sm:grid-cols-3 gap-2",
									children: toolCatalog.map((tool) => {
										const Icon = getToolIcon(tool.id);
										const active = selectedTool === tool.id;
										const permitted = config.toolPermissions[tool.permissionKey];
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setSelectedTool(tool.id);
												setToolResult(null);
											},
											className: `text-left rounded-xl border p-2.5 space-y-1 transition-colors ${active ? "border-red-500/75 bg-red-950/30 text-red-100" : "border-white/10 bg-[#080607] text-neutral-300 hover:border-white/25"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between gap-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5 text-orange-300 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `font-mono text-[9px] ${permitted ? "text-emerald-400" : "text-neutral-500"}`,
													children: permitted ? "ON" : "OFF"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-medium leading-tight",
												children: tool.name
											})]
										}, tool.id);
									})
								}),
								activeToolDef && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-xl border border-white/10 bg-[#070506] p-3.5 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-0.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-semibold text-neutral-100",
													children: activeToolDef.name
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-400",
													children: activeToolDef.description
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-orange-300/85",
													children: activeToolDef.platformNote
												})
											]
										}),
										selectedTool === "file_analysis" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											rows: 5,
											value: toolInputPrimary,
											onChange: (e) => setToolInputPrimary(e.target.value),
											placeholder: activeToolDef.inputHint,
											className: "w-full rounded-lg border border-white/15 bg-[#0C0708] px-3 py-2 text-xs font-mono text-neutral-100 focus:border-red-500 focus:outline-none"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: toolInputPrimary,
											onChange: (e) => setToolInputPrimary(e.target.value),
											placeholder: activeToolDef.inputHint,
											className: "w-full rounded-lg border border-white/15 bg-[#0C0708] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
										}),
										(selectedTool === "file_analysis" || selectedTool === "device_action") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: toolInputSecondary,
											onChange: (e) => setToolInputSecondary(e.target.value),
											placeholder: selectedTool === "file_analysis" ? "Optional filename (e.g. server.ts)" : "Optional target (e.g. memory / tasks / settings)",
											className: "w-full rounded-lg border border-white/15 bg-[#0C0708] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex items-center justify-end gap-2",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												disabled: toolRunning,
												onClick: () => void handleRunManualTool(false),
												className: "px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40",
												children: [toolRunning ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Run Tool" })]
											})
										})
									]
								}),
								toolResult && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `rounded-xl border p-3.5 space-y-2 text-xs ${toolResult.ok ? "border-emerald-500/35 bg-emerald-950/15 text-emerald-100" : toolResult.requiresConfirmation ? "border-amber-500/45 bg-amber-950/20 text-amber-100" : "border-rose-500/40 bg-rose-950/20 text-rose-100"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-medium",
											children: toolResult.summary
										}),
										toolResult.requiresConfirmation && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleRunManualTool(true),
											className: "px-3 py-1.5 rounded-lg bg-amber-500 text-black font-semibold text-xs hover:bg-amber-400",
											children: "Confirm & Execute"
										}),
										toolResult.data !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
											className: "rounded-lg bg-black/50 border border-white/10 p-2.5 text-[11px] font-mono text-neutral-200 overflow-x-auto max-h-64",
											children: JSON.stringify(toolResult.data, null, 2)
										})
									]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							className: "lg:col-span-5 rounded-2xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-sm font-semibold text-neutral-100",
									children: "Security Audit Trail"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void loadAuditLogs(),
									className: "text-xs text-orange-300 hover:underline",
									children: "Refresh"
								})]
							}), auditLogs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-neutral-500",
								children: "No Ultron audit records found yet."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-2 max-h-[520px] overflow-y-auto pr-1",
								children: auditLogs.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-xl border border-white/10 bg-[#080506] p-3 space-y-1 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono font-medium text-neutral-200 truncate",
												children: entry.toolId
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `font-mono text-[9px] px-1.5 py-0.5 rounded border shrink-0 ${AUDIT_STATUS_CLASS[entry.status]}`,
												children: entry.status
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-neutral-400 break-words",
											children: entry.summary
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-neutral-500",
											children: new Date(entry.createdAt).toLocaleString()
										})
									]
								}, entry.id))
							})]
						})]
					}),
					tab === "SETTINGS" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "max-w-5xl mx-auto space-y-6",
						children: [
							saveNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "rounded-lg border border-amber-500/35 bg-amber-950/20 px-3.5 py-2 text-xs text-amber-100",
								children: saveNotice
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UltronEngineSettingsPanel, {
								config,
								providers: status?.providers || [],
								keyStatuses: status?.keyStatuses || [],
								saving: savingConfig,
								onSaveConfig: handleSaveConfig,
								onSaveKey: handleSaveKey,
								onTestConnection: handleTestConnection
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
								className: "rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UltronSettingsPanel, {
									settings: ultronSettings,
									onChange: updateUltronSettings,
									onReset: resetUltronSettings,
									onToggleFullscreen: () => setUltronFullscreenOpen(true)
								})
							}),
							status?.platformCapabilities && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-orange-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-sm font-semibold text-neutral-100",
										children: "Platform Boundaries & Capabilities"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium text-neutral-200",
												children: "Voice Recognition"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-neutral-400 leading-snug",
												children: status.platformCapabilities.webVoiceRecognition
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium text-neutral-200",
												children: "Offline Android Wake-Word"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-neutral-400 leading-snug",
												children: status.platformCapabilities.offlineWakeWordOnAndroid
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium text-neutral-200",
												children: "Windows PC Control"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-neutral-400 leading-snug",
												children: status.platformCapabilities.windowsPcControl
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-lg border border-white/10 bg-[#080506] p-3 space-y-0.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium text-neutral-200",
												children: "Arbitrary Shell Execution"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-neutral-400 leading-snug",
												children: status.platformCapabilities.shellExecution
											})]
										})
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("footer", {
						className: "max-w-7xl mx-auto pt-4 pb-2 text-center text-[11px] font-mono text-neutral-500",
						children: "FAIZA AI — ULTRON MODE · Developed by Faisal Ahmed"
					})
				]
			})
		]
	});
};
export { UltronModePage };
