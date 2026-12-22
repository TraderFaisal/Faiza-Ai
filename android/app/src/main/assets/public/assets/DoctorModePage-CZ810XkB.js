import { a as resolveApiUrl, c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { B as Trash2, Ct as MessageSquare, F as Volume2, K as Sparkles, L as UserCheck, P as VolumeX, Q as ShieldCheck, R as TriangleAlert, St as MicOff, U as Stethoscope, Ut as FileText, W as Square, an as CircleCheck, dt as PhoneCall, j as X, kt as LoaderCircle, mt as Paperclip, nt as Send, on as ChevronUp, rt as Search, sn as ChevronDown, tt as Settings2, xt as Mic, yn as Activity } from "./index-Cc46zSvl.js";
import { t as Image } from "./image-DGvICgU4.js";
import { Ct as auth, St as getDeviceHeaders, _t as startVoiceCapture, r as useFaiza, vt as faizaVoicePlayer } from "./FaizaContext-DW5sXC9H.js";
import { t as Save } from "./save-C6wZuhhA.js";
import { t as Upload } from "./upload-DUGrKpJ_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ClipboardList = createLucideIcon("clipboard-list", [
	["rect", {
		width: "8",
		height: "4",
		x: "8",
		y: "2",
		rx: "1",
		ry: "1",
		key: "tgr4d6"
	}],
	["path", {
		d: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2",
		key: "116196"
	}],
	["path", {
		d: "M12 11h4",
		key: "1jrz19"
	}],
	["path", {
		d: "M12 16h4",
		key: "n85exb"
	}],
	["path", {
		d: "M8 11h.01",
		key: "1dfujw"
	}],
	["path", {
		d: "M8 16h.01",
		key: "18s6g9"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Pill = createLucideIcon("pill", [["path", {
	d: "m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z",
	key: "wa1lgi"
}], ["path", {
	d: "m8.5 8.5 7 7",
	key: "rvfmvr"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ScanLine = createLucideIcon("scan-line", [
	["path", {
		d: "M3 7V5a2 2 0 0 1 2-2h2",
		key: "aa7l1z"
	}],
	["path", {
		d: "M17 3h2a2 2 0 0 1 2 2v2",
		key: "4qcy5o"
	}],
	["path", {
		d: "M21 17v2a2 2 0 0 1-2 2h-2",
		key: "6vwrx8"
	}],
	["path", {
		d: "M7 21H5a2 2 0 0 1-2-2v-2",
		key: "ioqczr"
	}],
	["path", {
		d: "M7 12h10",
		key: "b7w52i"
	}]
]);
// src/services/doctor/doctorClient.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
async function getAuthHeaders() {
	const user = auth.currentUser;
	if (!user) throw new Error("Please sign in to use FAIZA Doctor Mode.");
	return {
		"Content-Type": "application/json",
		Authorization: `Bearer ${await user.getIdToken()}`,
		...getDeviceHeaders(user.uid)
	};
}
var doctorClient = {
	async bootstrap() {
		const res = await fetch(resolveApiUrl("/api/doctor/bootstrap"), { headers: await getAuthHeaders() });
		if (!res.ok) {
			const err = await res.json().catch(() => ({}));
			throw new Error(err.error || "Failed to load Doctor Mode data.");
		}
		return await res.json();
	},
	async saveSettings(patch) {
		const res = await fetch(resolveApiUrl("/api/doctor/settings"), {
			method: "PUT",
			headers: await getAuthHeaders(),
			body: JSON.stringify(patch)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.settings) throw new Error(data.error || "Failed to save Doctor Mode settings.");
		return data.settings;
	},
	async saveProfile(profile) {
		const res = await fetch(resolveApiUrl("/api/doctor/profile"), {
			method: "PUT",
			headers: await getAuthHeaders(),
			body: JSON.stringify(profile)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.profile) throw new Error(data.error || "Failed to save health profile.");
		return data.profile;
	},
	async deleteProfile() {
		const res = await fetch(resolveApiUrl("/api/doctor/profile"), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Failed to delete health profile.");
		}
	},
	async deleteSession(sessionId) {
		const res = await fetch(resolveApiUrl(`/api/doctor/history/${encodeURIComponent(sessionId)}`), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Failed to delete consultation.");
		}
	},
	async clearHistory() {
		const res = await fetch(resolveApiUrl("/api/doctor/history"), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Failed to clear consultation history.");
		}
	},
	async deleteAllDoctorData() {
		const res = await fetch(resolveApiUrl("/api/doctor/data"), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Failed to delete Doctor Mode data.");
		}
	},
	async streamConsult(params) {
		const res = await fetch(resolveApiUrl("/api/doctor/consult"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({
				sessionId: params.sessionId,
				message: params.message,
				language: params.language,
				attachment: params.attachment,
				history: params.history
			}),
			signal: params.signal
		});
		if (!res.ok) {
			const errData = await res.json().catch(() => ({}));
			throw new Error(errData.error || `Consultation request failed (${res.status}).`);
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
			for (const block of blocks) for (const line of block.split("\n")) {
				if (!line.startsWith("data:")) continue;
				const raw = line.slice(5).trim();
				if (!raw) continue;
				try {
					params.onEvent(JSON.parse(raw));
				} catch {}
			}
		}
	},
	async analyzeSymptoms(payload) {
		const res = await fetch(resolveApiUrl("/api/doctor/symptoms"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(payload)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Failed to analyze symptoms.");
		return data;
	},
	async analyzeReport(params) {
		const res = await fetch(resolveApiUrl("/api/doctor/report/analyze"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Failed to analyze health report.");
		return data;
	},
	async lookupMedicine(params) {
		const res = await fetch(resolveApiUrl("/api/doctor/medicine/info"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Failed to look up medicine information.");
		return data;
	},
	async analyzeImage(params) {
		const res = await fetch(resolveApiUrl("/api/doctor/image/analyze"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Failed to analyze medical image.");
		return data;
	}
};
// src/types/doctor.ts
var DOCTOR_CHARACTER_IMAGE_SRC = "/assets/faiza-doctor.png";
var DOCTOR_STATE_META = {
	IDLE: {
		id: "IDLE",
		label: "Ready",
		shortNote: "Standing by for your health question",
		accentClass: "text-cyan-300"
	},
	LISTENING: {
		id: "LISTENING",
		label: "Listening",
		shortNote: "Capturing your voice message",
		accentClass: "text-sky-300"
	},
	THINKING: {
		id: "THINKING",
		label: "Thinking",
		shortNote: "Organizing educational guidance",
		accentClass: "text-teal-300"
	},
	SPEAKING: {
		id: "SPEAKING",
		label: "Speaking",
		shortNote: "Reading response aloud",
		accentClass: "text-cyan-200"
	},
	ANALYZING: {
		id: "ANALYZING",
		label: "Analyzing",
		shortNote: "Reviewing your report or image",
		accentClass: "text-emerald-300"
	},
	SUCCESS: {
		id: "SUCCESS",
		label: "Complete",
		shortNote: "Summary ready for review",
		accentClass: "text-emerald-300"
	},
	ERROR: {
		id: "ERROR",
		label: "Attention",
		shortNote: "Something interrupted the request",
		accentClass: "text-rose-300"
	}
};
var DOCTOR_TOPICS = [
	{
		id: "general",
		label: "General Wellness"
	},
	{
		id: "cardiology",
		label: "Heart & Chest"
	},
	{
		id: "respiratory",
		label: "Breathing & Lungs"
	},
	{
		id: "digestive",
		label: "Stomach & Digestion"
	},
	{
		id: "neurology",
		label: "Head & Nerves"
	},
	{
		id: "dermatology",
		label: "Skin & Hair"
	},
	{
		id: "fever_infection",
		label: "Fever & Infection"
	},
	{
		id: "medication",
		label: "Medicines"
	},
	{
		id: "lab_report",
		label: "Lab Report"
	},
	{
		id: "mental_wellness",
		label: "Stress & Sleep"
	},
	{
		id: "womens_health",
		label: "Women’s Health"
	},
	{
		id: "nutrition",
		label: "Nutrition & Hydration"
	}
];
var DOCTOR_DEFAULT_SETTINGS = {
	characterSize: 100,
	characterPositionX: 0,
	characterPositionY: 0,
	animationIntensity: "balanced",
	theme: "clinical_cyan",
	language: "auto",
	voiceName: "Aoede",
	voiceRate: 1,
	autoSpeakReplies: false,
	saveHistory: true,
	allowReportSummarySaving: false,
	shareProfileWithAi: true
};
var EMPTY_DOCTOR_HEALTH_PROFILE = {
	age: "",
	medicalHistory: "",
	allergies: "",
	currentMedications: "",
	preferredLanguage: "auto",
	notes: ""
};
// src/components/Doctor/DoctorCharacter.tsx
var import_jsx_runtime = require_jsx_runtime();
var SPEED_FACTOR = {
	subtle: .72,
	balanced: 1,
	dynamic: 1.32
};
function getMotionClass(state) {
	switch (state) {
		case "LISTENING": return "animate-doctor-listen";
		case "THINKING": return "animate-doctor-think";
		case "SPEAKING": return "animate-doctor-speak";
		case "ANALYZING": return "animate-doctor-analyze";
		case "SUCCESS": return "animate-doctor-success";
		case "ERROR": return "animate-doctor-error";
		default: return "animate-doctor-breathe";
	}
}
function getStateIcon(state) {
	switch (state) {
		case "LISTENING": return Mic;
		case "THINKING": return Sparkles;
		case "SPEAKING": return Volume2;
		case "ANALYZING": return ScanLine;
		case "SUCCESS": return CircleCheck;
		case "ERROR": return TriangleAlert;
		default: return Activity;
	}
}
var DoctorCharacter = ({ state, audioLevel = 0, sizePercent = 100, positionX = 0, positionY = 0, animationIntensity = "balanced", compact = false, className = "" }) => {
	const [imageError, setImageError] = (0, import_react.useState)(false);
	const clampedLevel = Math.min(1, Math.max(0, audioLevel));
	const scaleFactor = Math.min(135, Math.max(65, sizePercent)) / 100;
	const speed = SPEED_FACTOR[animationIntensity];
	const stateMeta = DOCTOR_STATE_META[state];
	const StateIcon = getStateIcon(state);
	const isError = state === "ERROR";
	const isSuccess = state === "SUCCESS";
	const isAnalyzing = state === "ANALYZING";
	const isThinking = state === "THINKING";
	const isSpeaking = state === "SPEAKING";
	const isListening = state === "LISTENING";
	const wrapperStyle = (0, import_react.useMemo)(() => ({
		"--doctor-speed": String(speed),
		transform: `translate3d(${positionX}%, ${positionY}%, 0) scale(${scaleFactor})`
	}), [
		positionX,
		positionY,
		scaleFactor,
		speed
	]);
	const auraStyle = (0, import_react.useMemo)(() => {
		const reactiveScale = isSpeaking || isListening ? 1 + clampedLevel * .14 : 1;
		return {
			background: `radial-gradient(circle at 50% 42%, ${isError ? "rgba(244, 63, 94, 0.34)" : isSuccess ? "rgba(16, 185, 129, 0.30)" : isAnalyzing ? "rgba(20, 184, 166, 0.34)" : "rgba(6, 182, 212, 0.28)"} 0%, rgba(14, 116, 144, 0.12) 42%, rgba(6, 13, 26, 0) 72%)`,
			transform: `scale(${reactiveScale})`,
			transition: "transform 140ms ease-out, background 260ms ease"
		};
	}, [
		clampedLevel,
		isAnalyzing,
		isError,
		isListening,
		isSpeaking,
		isSuccess
	]);
	const imageFilter = isError ? "drop-shadow(0 0 24px rgba(244,63,94,0.38))" : isSuccess ? "drop-shadow(0 0 24px rgba(16,185,129,0.36))" : isSpeaking || isListening ? `drop-shadow(0 0 ${Math.round(18 + clampedLevel * 22)}px rgba(56,189,248,${(.28 + clampedLevel * .28).toFixed(2)}))` : isAnalyzing ? "drop-shadow(0 0 24px rgba(45,212,191,0.36))" : "drop-shadow(0 10px 28px rgba(6,182,212,0.22))";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `relative flex flex-col items-center justify-end overflow-hidden select-none ${compact ? "h-[260px] sm:h-[300px]" : "h-[320px] sm:h-[400px] lg:h-[460px]"} ${className}`,
		"aria-label": `FAIZA Doctor character (${stateMeta.label})`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none absolute inset-0 animate-doctor-aura",
				style: auraStyle
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				"aria-hidden": "true",
				className: `pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-opacity duration-300 ${compact ? "h-48 w-48" : "h-64 w-64 sm:h-76 sm:w-76"} ${isError ? "border-rose-400/30 opacity-80" : isThinking || isAnalyzing || isListening ? "border-cyan-400/30 opacity-90" : "border-cyan-400/15 opacity-45"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `absolute inset-0 rounded-full border border-dashed ${isError ? "border-rose-400/25" : "border-teal-300/25"} ${isThinking || isAnalyzing ? "animate-doctor-ring-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `absolute inset-5 rounded-full border border-dotted ${isError ? "border-rose-300/20" : "border-sky-300/20"} ${isThinking || isAnalyzing || isListening ? "animate-doctor-ring-reverse" : ""}` })]
			}),
			(isThinking || isAnalyzing) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none absolute inset-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "animate-doctor-particle-1 absolute left-[24%] top-[42%] h-1.5 w-1.5 rounded-full bg-cyan-300/80" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "animate-doctor-particle-2 absolute right-[26%] top-[36%] h-2 w-2 rounded-full bg-teal-300/75" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "animate-doctor-particle-3 absolute left-[62%] top-[52%] h-1.5 w-1.5 rounded-full bg-sky-300/80" })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				style: wrapperStyle,
				className: "relative z-10 flex h-full w-full items-end justify-center transition-transform duration-200 ease-out",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: `relative flex h-full w-full items-end justify-center ${getMotionClass(state)}`,
					children: [!imageError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: DOCTOR_CHARACTER_IMAGE_SRC,
						alt: "FAIZA Doctor AI assistant",
						draggable: false,
						onError: () => setImageError(true),
						className: "h-full w-auto max-w-full object-contain object-bottom bg-transparent pointer-events-none",
						style: { filter: imageFilter }
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-12 flex flex-col items-center gap-3 rounded-2xl border border-cyan-400/25 bg-[#0B162B]/90 px-6 py-8 text-center",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stethoscope, { className: "h-10 w-10 text-cyan-300" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-medium text-slate-200",
								children: "Doctor visual asset unavailable"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-400",
								children: "Expected at /assets/faiza-doctor.png"
							})
						]
					}), isAnalyzing && !imageError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						"aria-hidden": "true",
						className: "pointer-events-none absolute inset-x-[18%] inset-y-4 overflow-hidden rounded-xl",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "animate-doctor-scanline h-10 w-full bg-gradient-to-b from-transparent via-cyan-300/30 to-transparent" })
					})]
				})
			}),
			(isListening || isSpeaking) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none absolute bottom-12 left-1/2 z-20 flex -translate-x-1/2 items-end gap-1",
				children: [
					.45,
					.8,
					1,
					.72,
					.5,
					.9,
					.6
				].map((weight, i) => {
					const height = Math.max(4, Math.round((isSpeaking ? 10 : 8) + clampedLevel * 20 * weight));
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "w-1 rounded-full bg-cyan-300/80 transition-[height] duration-100 ease-out",
						style: { height: `${height}px` }
					}, i);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative z-20 mt-auto flex w-full items-center justify-center pb-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: `flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-medium backdrop-blur-md ${isError ? "border-rose-400/35 bg-rose-950/75 text-rose-200" : isSuccess ? "border-emerald-400/35 bg-emerald-950/70 text-emerald-200" : "border-cyan-400/25 bg-[#060D1A]/80 text-cyan-100"}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StateIcon, { className: `h-3.5 w-3.5 ${stateMeta.accentClass}` }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "whitespace-nowrap",
							children: stateMeta.label
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-slate-500",
							children: "·"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate text-slate-300 max-w-[180px] sm:max-w-[240px]",
							children: stateMeta.shortNote
						})
					]
				})
			})
		]
	});
};
// src/services/doctor/doctorSafety.ts
var NO_EMERGENCY = {
	isEmergency: false,
	severity: "NONE",
	matchedTriggers: [],
	headline: "",
	immediateAdvice: "",
	hotlineNumber: "999",
	hotlineLabel: "Bangladesh Emergency Service"
};
var EMERGENCY_PATTERNS = [
	{
		label: "Severe chest pain / possible heart attack",
		severity: "CRITICAL",
		regex: /\b(chest pain|chest pressure|tightness in chest|crushing chest|heart attack|cardiac arrest|left arm pain with chest)\b|(বুকে\s*ব্যথা|বুকে\s*চাপ|বুক\s*ধড়ফড়|হার্ট\s*অ্যাটাক)|(buke\s*(betha|byatha|chap)|heart\s*attack)/i
	},
	{
		label: "Difficulty breathing / choking",
		severity: "CRITICAL",
		regex: /\b(difficulty breathing|can'?t breathe|cannot breathe|shortness of breath|gasping|choking|blue lips|turning blue|respiratory distress)\b|(শ্বাসকষ্ট|শ্বাস\s*নিতে\s*কষ্ট|দম\s*বন্ধ|ঠোঁট\s*নীল)|(shwash\s*kosto|shas\s*kosto|dom\s*bondho|shortness\s*of\s*breath)/i
	},
	{
		label: "Possible stroke / sudden weakness or paralysis",
		severity: "CRITICAL",
		regex: /\b(stroke|sudden weakness|one side.*weak|paralysis|slurred speech|face droop|facial droop|cannot move arm|sudden numbness)\b|(স্ট্রোক|প্যারালাইসিস|মুখ\s*বেঁকে|কথা\s*জড়িয়ে|হঠাৎ\s*দুর্বল|অবশ\s*হয়ে)|(stroke|paralysis|obosh|muk\s*beke|kotha\s*joriye)/i
	},
	{
		label: "Loss of consciousness / seizure",
		severity: "CRITICAL",
		regex: /\b(unconscious|passed out|fainted.*not waking|unresponsive|not waking up|seizure|convulsion|fits)\b|(অজ্ঞান|জ্ঞান\s*হারিয়ে|খিঁচুনি|সচেতন\s*নয়)|(ogyan|agyan|khichuni|fainted)/i
	},
	{
		label: "Severe bleeding",
		severity: "CRITICAL",
		regex: /\b(severe bleeding|heavy bleeding|uncontrolled bleeding|won'?t stop bleeding|coughing up blood|vomiting blood)\b|(প্রচুর\s*রক্তপাত|অতিরিক্ত\s*রক্তপাত|রক্ত\s*বমি|রক্ত\s*পড়ছে\s*থামছে\s*না)|(rokto\s*bomi|prochur\s*roktopat|bleeding\s*won'?t\s*stop)/i
	},
	{
		label: "Severe allergic reaction (anaphylaxis)",
		severity: "CRITICAL",
		regex: /\b(anaphylaxis|severe allergic reaction|swollen throat|throat closing|swollen tongue|lips swelling.*breath)\b|(গলা\s*ফুলে\s*যাচ্ছে|জিহ্বা\s*ফুলে|মারাত্মক\s*অ্যালার্জি)|(gola\s*fule|allergic\s*shock|anaphylaxis)/i
	},
	{
		label: "Suspected poisoning or overdose",
		severity: "CRITICAL",
		regex: /\b(poison|poisoning|overdose|swallowed chemical|drank bleach|took too many pills|accidental ingestion)\b|(বিষ\s*পান|বিষক্রিয়া|ওভারডোজ|অতিরিক্ত\s*ওষুধ\s*খেয়ে|বিষ\s*খেয়ে)|(bish\s*pan|bish\s*kheye|overdose|poison)/i
	},
	{
		label: "Suicidal or self-harm crisis",
		severity: "CRITICAL",
		regex: /\b(suicidal|want to kill myself|end my life|hurt myself|self[- ]?harm)\b|(আত্মহত্যা|নিজেকে\s*শেষ|মরে\s*যেতে\s*চাই)|(suicide|nijeke\s*shesh|more\s*jete\s*chai)/i
	},
	{
		label: "High fever with stiff neck or confusion",
		severity: "URGENT",
		regex: /\b(stiff neck.*fever|fever.*stiff neck|confusion.*fever|severe sudden headache|worst headache of my life)\b|(তীব্র\s*জ্বর.*ঘাড়\s*শক্ত|হঠাৎ\s*তীব্র\s*মাথাব্যথা)/i
	}
];
function detectMedicalEmergency(input) {
	const text = (input || "").trim();
	if (!text) return NO_EMERGENCY;
	const matchedTriggers = [];
	let highestSeverity = "NONE";
	for (const pattern of EMERGENCY_PATTERNS) if (pattern.regex.test(text)) {
		matchedTriggers.push(pattern.label);
		if (pattern.severity === "CRITICAL") highestSeverity = "CRITICAL";
		else if (highestSeverity === "NONE") highestSeverity = "URGENT";
	}
	if (matchedTriggers.length === 0) return NO_EMERGENCY;
	const isCritical = highestSeverity === "CRITICAL";
	return {
		isEmergency: true,
		severity: highestSeverity,
		matchedTriggers,
		headline: isCritical ? "Possible Medical Emergency — Seek Immediate Care" : "Urgent Warning Sign Detected",
		immediateAdvice: isCritical ? "Please call emergency services right away (999 in Bangladesh) or go to the nearest hospital emergency department immediately. Do not wait for an AI reply, and ask someone nearby to stay with you." : "These symptoms can signal an urgent condition. Please contact a doctor or visit an urgent care / emergency department promptly, or call 999 in Bangladesh if symptoms worsen.",
		hotlineNumber: "999",
		hotlineLabel: "Bangladesh National Emergency Service"
	};
}
// src/components/Doctor/MedicalEmergencyBanner.tsx
var MedicalEmergencyBanner = ({ emergency, onDismiss }) => {
	if (!emergency || !emergency.isEmergency) return null;
	const isCritical = emergency.severity === "CRITICAL";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "alert",
		"aria-live": "assertive",
		className: `rounded-xl border px-4 py-3.5 backdrop-blur-md ${isCritical ? "border-rose-400/55 bg-rose-950/85 text-rose-50" : "border-amber-400/45 bg-amber-950/80 text-amber-50"}`,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-start gap-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${isCritical ? "border-rose-300/40 bg-rose-500/20 text-rose-200" : "border-amber-300/40 bg-amber-500/20 text-amber-200"}`,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "h-5 w-5" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 flex-1 space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-semibold tracking-tight",
								children: emergency.headline
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
								href: `tel:${emergency.hotlineNumber}`,
								className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${isCritical ? "bg-rose-500 text-white hover:bg-rose-400" : "bg-amber-400 text-slate-950 hover:bg-amber-300"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneCall, { className: "h-3.5 w-3.5" }),
									"Call ",
									emergency.hotlineNumber
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs leading-relaxed text-slate-100/95",
							children: emergency.immediateAdvice
						}),
						emergency.matchedTriggers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[11px] text-slate-200/80",
							children: ["Flagged warning signs: ", emergency.matchedTriggers.join(" · ")]
						})
					]
				}),
				onDismiss && !isCritical && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onDismiss,
					"aria-label": "Dismiss warning",
					className: "rounded-lg p-1 text-amber-200/80 hover:bg-white/10 hover:text-white",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-4 w-4" })
				})
			]
		})
	});
};
// src/components/Doctor/DoctorConsultationPanel.tsx
var STARTER_PROMPTS = [
	"I have a mild fever and body ache since yesterday",
	"আমার গত ২ দিন ধরে মাথা ব্যথা আর ক্লান্তি লাগছে",
	"What does a slightly high cholesterol result mean?",
	"How can I prepare questions for my doctor visit?"
];
var DoctorConsultationPanel = ({ sessionId, messages, language, saveHistory, externalPrompt, onExternalPromptConsumed, onMessagesChange, onSessionIdChange, onTopicDetected, onEmergencyChange, onCharacterStateChange, onNewSession, onHistoryRefresh, onSpeakReply, autoSpeakReplies = false }) => {
	const [input, setInput] = (0, import_react.useState)("");
	const [isStreaming, setIsStreaming] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [followUps, setFollowUps] = (0, import_react.useState)([]);
	const [attachment, setAttachment] = (0, import_react.useState)(null);
	const [inlineEmergency, setInlineEmergency] = (0, import_react.useState)(null);
	const abortRef = (0, import_react.useRef)(null);
	const fileInputRef = (0, import_react.useRef)(null);
	const bottomRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		bottomRef.current?.scrollIntoView({
			behavior: "smooth",
			block: "end"
		});
	}, [messages.length, isStreaming]);
	(0, import_react.useEffect)(() => {
		if (!externalPrompt?.text) return;
		sendMessage(externalPrompt.text);
		onExternalPromptConsumed?.();
	}, [externalPrompt?.id]);
	const handleFilePick = (file) => {
		if (!file) return;
		if (![
			"application/pdf",
			"image/png",
			"image/jpeg",
			"image/webp"
		].includes(file.type)) {
			setError("Attach a PDF, PNG, JPG, or WebP file only.");
			return;
		}
		if (file.size > 8388608) {
			setError("Attachment must be 8 MB or smaller.");
			return;
		}
		setError(null);
		const reader = new FileReader();
		reader.onload = () => {
			const result = typeof reader.result === "string" ? reader.result : "";
			const base64 = result.includes(",") ? result.split(",")[1] : result;
			setAttachment({
				fileName: file.name,
				mimeType: file.type,
				base64Data: base64
			});
		};
		reader.readAsDataURL(file);
	};
	const stopStream = () => {
		abortRef.current?.abort();
		abortRef.current = null;
		setIsStreaming(false);
		onCharacterStateChange("IDLE");
	};
	const sendMessage = async (overrideText) => {
		const text = (overrideText ?? input).trim();
		if (!text && !attachment || isStreaming) return;
		setError(null);
		setFollowUps([]);
		const instantEmergency = detectMedicalEmergency(text);
		if (instantEmergency.isEmergency) {
			setInlineEmergency(instantEmergency);
			onEmergencyChange(instantEmergency);
		}
		const userMsg = {
			id: `u_${Date.now()}`,
			role: "user",
			content: text || `Attached ${attachment?.fileName || "health file"} for educational review.`,
			createdAt: (/* @__PURE__ */ new Date()).toISOString(),
			hasAttachment: Boolean(attachment),
			attachmentLabel: attachment?.fileName
		};
		const assistantId = `a_${Date.now() + 1}`;
		const placeholder = {
			id: assistantId,
			role: "assistant",
			content: "",
			createdAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		const priorHistory = messages.slice(-8).map((m) => ({
			role: m.role,
			content: m.content
		}));
		const nextMessages = [
			...messages,
			userMsg,
			placeholder
		];
		onMessagesChange(nextMessages);
		setInput("");
		const currentAttachment = attachment;
		setAttachment(null);
		const controller = new AbortController();
		abortRef.current = controller;
		setIsStreaming(true);
		onCharacterStateChange(currentAttachment ? "ANALYZING" : "THINKING");
		let accumulated = "";
		try {
			await doctorClient.streamConsult({
				sessionId,
				message: userMsg.content,
				language,
				attachment: currentAttachment || void 0,
				history: priorHistory,
				signal: controller.signal,
				onEvent: (event) => {
					if (event.type === "meta") {
						onSessionIdChange(event.sessionId);
						onTopicDetected(event.topic);
						if (event.emergency?.isEmergency) {
							setInlineEmergency(event.emergency);
							onEmergencyChange(event.emergency);
						}
					} else if (event.type === "delta") {
						accumulated += event.text;
						onMessagesChange(nextMessages.map((m) => m.id === assistantId ? {
							...m,
							content: accumulated
						} : m));
					} else if (event.type === "done") {
						setFollowUps(event.followUpQuestions || []);
						if (event.saved) onHistoryRefresh();
						onCharacterStateChange("SUCCESS");
						setTimeout(() => {
							onCharacterStateChange("IDLE");
						}, 1400);
						if (autoSpeakReplies && accumulated.trim() && onSpeakReply) onSpeakReply(accumulated.trim());
					} else if (event.type === "error") {
						setError(event.error);
						onCharacterStateChange("ERROR");
					}
				}
			});
		} catch (err) {
			if (err?.name !== "AbortError") {
				const msg = err instanceof Error ? err.message : "Unable to complete consultation.";
				setError(msg);
				onCharacterStateChange("ERROR");
				if (!accumulated) onMessagesChange([...messages, userMsg]);
			}
		} finally {
			abortRef.current = null;
			setIsStreaming(false);
		}
	};
	const handleKeyDown = (e) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			sendMessage();
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 backdrop-blur-md overflow-hidden",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-2 border-b border-cyan-400/15 px-4 py-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-sm font-semibold text-slate-100",
					children: "AI Health Consultation"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-[11px] text-slate-400",
					children: ["Educational guidance in English, বাংলা, or Banglish · ", saveHistory ? "History on" : "Private session"]
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => {
						setInlineEmergency(null);
						setFollowUps([]);
						setError(null);
						onNewSession();
					},
					className: "inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/20 bg-[#060D1A]/80 px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200 whitespace-nowrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), "New Chat"]
				})]
			}),
			inlineEmergency?.isEmergency && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-3 pb-0",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalEmergencyBanner, {
					emergency: inlineEmergency,
					onDismiss: inlineEmergency.severity === "CRITICAL" ? void 0 : () => setInlineEmergency(null)
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] max-h-[460px]",
				children: [messages.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4 py-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs leading-relaxed text-slate-400",
						children: "Ask about symptoms, medicines, lab reports, or how to prepare for a doctor visit. Please do not share sensitive ID numbers."
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
						children: STARTER_PROMPTS.map((prompt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							dir: "auto",
							onClick: () => void sendMessage(prompt),
							className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors",
							children: prompt
						}, prompt))
					})]
				}) : messages.map((msg) => {
					const isUser = msg.role === "user";
					const topicLabel = msg.topic ? DOCTOR_TOPICS.find((t) => t.id === msg.topic)?.label : null;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `flex flex-col ${isUser ? "items-end" : "items-start"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							dir: "auto",
							className: `max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${isUser ? "border border-cyan-400/35 bg-cyan-500/20 text-cyan-50" : "border border-cyan-400/15 bg-[#060D1A]/85 text-slate-100"}`,
							children: [msg.hasAttachment && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mb-1.5 flex items-center gap-1.5 text-[11px] text-teal-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Paperclip, { className: "h-3 w-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: msg.attachmentLabel || "Attached file" })]
							}), msg.content || /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs text-cyan-300/80",
								children: "Preparing careful guidance…"
							})]
						}), !isUser && topicLabel && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "mt-1 px-1 text-[10px] text-slate-500",
							children: [topicLabel, " · Educational only"]
						})]
					}, msg.id);
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: bottomRef })]
			}),
			followUps.length > 0 && !isStreaming && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-wrap gap-2 px-4 pb-2",
				children: followUps.map((q) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					dir: "auto",
					onClick: () => void sendMessage(q),
					className: "rounded-lg border border-teal-400/25 bg-teal-500/10 px-2.5 py-1.5 text-xs text-teal-100 hover:bg-teal-500/20 transition-colors",
					children: q
				}, q))
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mx-4 mb-2 rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200",
				children: error
			}),
			attachment && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg border border-teal-400/30 bg-teal-950/35 px-3 py-1.5 text-xs text-teal-100",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 min-w-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Paperclip, { className: "h-3.5 w-3.5 shrink-0 text-teal-300" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate",
							children: attachment.fileName
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-teal-300/80 whitespace-nowrap",
							children: "Not stored on server"
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setAttachment(null),
					"aria-label": "Remove attachment",
					className: "rounded p-0.5 hover:bg-white/10",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-3.5 w-3.5" })
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "border-t border-cyan-400/15 bg-[#060D1A]/75 p-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-end gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							ref: fileInputRef,
							type: "file",
							accept: "application/pdf,image/png,image/jpeg,image/webp",
							className: "hidden",
							onChange: (e) => {
								handleFilePick(e.target.files?.[0] || null);
								e.target.value = "";
							}
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => fileInputRef.current?.click(),
							"aria-label": "Attach lab report or image",
							className: "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-[#0B162B] text-cyan-200 hover:border-cyan-400/45 transition-colors",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Paperclip, { className: "h-4 w-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							dir: "auto",
							rows: 1,
							value: input,
							onChange: (e) => setInput(e.target.value),
							onKeyDown: handleKeyDown,
							placeholder: "Describe a symptom or ask a health question…",
							className: "min-h-[44px] max-h-28 flex-1 resize-none rounded-xl border border-cyan-400/20 bg-[#0B162B] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
						}),
						isStreaming ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: stopStream,
							"aria-label": "Stop response",
							className: "flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/20 px-3.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "h-3.5 w-3.5 fill-current" }), "Stop"]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: !input.trim() && !attachment,
							onClick: () => void sendMessage(),
							"aria-label": "Send health question",
							className: "flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-4 text-xs font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-40 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "h-3.5 w-3.5" }), "Send"]
						})
					]
				})
			})
		]
	});
};
// src/components/Doctor/DoctorSettingsPanel.tsx
var VOICE_OPTIONS = [
	{
		id: "Aoede",
		label: "Aoede (Warm & calm)"
	},
	{
		id: "Kore",
		label: "Kore (Clear & gentle)"
	},
	{
		id: "Leda",
		label: "Leda (Soft clinical)"
	},
	{
		id: "Zephyr",
		label: "Zephyr (Crisp natural)"
	}
];
var DoctorSettingsPanel = ({ settings, onSettingsChange, onAllDataDeleted }) => {
	const [draft, setDraft] = (0, import_react.useState)(settings);
	const [saving, setSaving] = (0, import_react.useState)(false);
	const [wiping, setWiping] = (0, import_react.useState)(false);
	const [confirmWipe, setConfirmWipe] = (0, import_react.useState)(false);
	const [notice, setNotice] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)(null);
	const updateField = (key, value) => {
		const next = {
			...draft,
			[key]: value
		};
		setDraft(next);
		onSettingsChange(next);
	};
	const handleSave = async () => {
		setSaving(true);
		setNotice(null);
		setError(null);
		try {
			const saved = await doctorClient.saveSettings(draft);
			setDraft(saved);
			onSettingsChange(saved);
			setNotice("Doctor Mode settings saved.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to save settings.");
		} finally {
			setSaving(false);
		}
	};
	const handleWipeAll = async () => {
		setWiping(true);
		setError(null);
		setNotice(null);
		try {
			await doctorClient.deleteAllDoctorData();
			setDraft({ ...DOCTOR_DEFAULT_SETTINGS });
			setConfirmWipe(false);
			onAllDataDeleted();
			setNotice("All Doctor Mode history, profile, and settings have been deleted.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to delete Doctor Mode data.");
		} finally {
			setWiping(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings2, { className: "h-5 w-5 text-cyan-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-sm font-semibold text-slate-100",
					children: "Doctor Mode Settings"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-400",
					children: "Adjust character layout, medical theme, voice playback, and data privacy controls."
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "doc-size",
								className: "text-slate-300",
								children: "Character size"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-cyan-300",
								children: [draft.characterSize, "%"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "doc-size",
							type: "range",
							min: 65,
							max: 135,
							value: draft.characterSize,
							onChange: (e) => updateField("characterSize", Number(e.target.value)),
							className: "w-full accent-cyan-400"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "doc-pos-x",
								className: "text-slate-300",
								children: "Horizontal offset"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-cyan-300",
								children: [draft.characterPositionX, "%"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "doc-pos-x",
							type: "range",
							min: -25,
							max: 25,
							value: draft.characterPositionX,
							onChange: (e) => updateField("characterPositionX", Number(e.target.value)),
							className: "w-full accent-cyan-400"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "doc-pos-y",
								className: "text-slate-300",
								children: "Vertical offset"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-cyan-300",
								children: [draft.characterPositionY, "%"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "doc-pos-y",
							type: "range",
							min: -20,
							max: 20,
							value: draft.characterPositionY,
							onChange: (e) => updateField("characterPositionY", Number(e.target.value)),
							className: "w-full accent-cyan-400"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "doc-anim",
							className: "text-xs text-slate-300",
							children: "Animation intensity"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							id: "doc-anim",
							value: draft.animationIntensity,
							onChange: (e) => updateField("animationIntensity", e.target.value),
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "subtle",
									children: "Subtle"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "balanced",
									children: "Balanced"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "dynamic",
									children: "Dynamic"
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-cyan-400/15 pt-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "doc-theme",
							className: "text-xs text-slate-300",
							children: "Medical theme"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							id: "doc-theme",
							value: draft.theme,
							onChange: (e) => updateField("theme", e.target.value),
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "clinical_cyan",
									children: "Clinical Cyan"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "deep_navy",
									children: "Deep Navy"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "teal_hud",
									children: "Teal Glass"
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "doc-lang",
							className: "text-xs text-slate-300",
							children: "Default language"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							id: "doc-lang",
							value: draft.language,
							onChange: (e) => updateField("language", e.target.value),
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "auto",
									children: "Auto Detect"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "en",
									children: "English"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "bn",
									children: "বাংলা (Bengali)"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "banglish",
									children: "Banglish"
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "doc-voice",
							className: "text-xs text-slate-300",
							children: "Consultation voice"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							id: "doc-voice",
							value: draft.voiceName,
							onChange: (e) => updateField("voiceName", e.target.value),
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/55",
							children: VOICE_OPTIONS.map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: v.id,
								children: v.label
							}, v.id))
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex justify-between text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "doc-rate",
						className: "text-slate-300",
						children: "Voice speed"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "font-mono tabular-nums text-cyan-300",
						children: [draft.voiceRate, "×"]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					id: "doc-rate",
					type: "range",
					min: .75,
					max: 1.35,
					step: .05,
					value: draft.voiceRate,
					onChange: (e) => updateField("voiceRate", Number(e.target.value)),
					className: "w-full accent-cyan-400"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2.5 border-t border-cyan-400/15 pt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "text-xs font-semibold uppercase tracking-wider text-slate-300",
					children: "Privacy & Data Preferences"
				}), [
					{
						key: "autoSpeakReplies",
						title: "Auto-read consultation replies aloud",
						desc: "Plays each completed response using your selected voice."
					},
					{
						key: "saveHistory",
						title: "Save consultation history",
						desc: "Keep text consultation threads so you can revisit them later."
					},
					{
						key: "allowReportSummarySaving",
						title: "Save brief lab report summaries",
						desc: "Raw PDF and image files are never stored on the server regardless of this setting."
					},
					{
						key: "shareProfileWithAi",
						title: "Include my optional health profile in answers",
						desc: "Helps tailor educational notes to your stated allergies or medicines."
					}
				].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 p-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-0.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-medium text-slate-100",
							children: item.title
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-400",
							children: item.desc
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "checkbox",
						checked: Boolean(draft[item.key]),
						onChange: (e) => updateField(item.key, e.target.checked),
						className: "mt-0.5 h-4 w-4 accent-cyan-400"
					})]
				}, item.key))]
			}),
			notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "rounded-lg border border-emerald-400/30 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200",
				children: notice
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "rounded-lg border border-rose-400/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200",
				children: error
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3 border-t border-cyan-400/15 pt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					disabled: saving,
					onClick: () => void handleSave(),
					className: "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-5 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-50",
					children: [saving ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "h-4 w-4" }), "Save Settings"]
				}), !confirmWipe ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setConfirmWipe(true),
					className: "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/20",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), "Delete All Doctor Data"]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: wiping,
						onClick: () => void handleWipeAll(),
						className: "rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50",
						children: wiping ? "Deleting…" : "Confirm Delete All"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setConfirmWipe(false),
						className: "rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800",
						children: "Cancel"
					})]
				})]
			})
		]
	});
};
// src/components/Doctor/DoctorVoicePanel.tsx
var DoctorVoicePanel = ({ language, voiceName, voiceRate, isSpeaking, onLanguageChange, onTranscriptFinal, onListeningChange, onAudioLevelChange, onSpeakingChange, lastAssistantText }) => {
	const [isListening, setIsListening] = (0, import_react.useState)(false);
	const [isTranscribing, setIsTranscribing] = (0, import_react.useState)(false);
	const [interimText, setInterimText] = (0, import_react.useState)("");
	const [level, setLevel] = (0, import_react.useState)(0);
	const [error, setError] = (0, import_react.useState)(null);
	const sessionRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		return () => {
			sessionRef.current?.abort();
			faizaVoicePlayer.stop();
		};
	}, []);
	const stopListening = () => {
		sessionRef.current?.stop();
		sessionRef.current = null;
		setIsListening(false);
		setLevel(0);
		onListeningChange(false);
		onAudioLevelChange(0);
	};
	const toggleListening = async () => {
		setError(null);
		if (isListening) {
			stopListening();
			return;
		}
		if (isSpeaking) {
			faizaVoicePlayer.stop();
			onSpeakingChange(false);
		}
		try {
			faizaVoicePlayer.unlockAudio();
			const langLabel = language === "bn" ? "Bangla" : language === "en" ? "English" : "Auto";
			setInterimText("");
			setIsListening(true);
			onListeningChange(true);
			const session = await startVoiceCapture({
				language: langLabel,
				onInterim: (txt) => setInterimText(txt),
				onTranscribingStart: () => setIsTranscribing(true),
				onTranscribingEnd: () => setIsTranscribing(false),
				onLevel: (lvl) => {
					setLevel(lvl);
					onAudioLevelChange(lvl);
				},
				onFinal: (txt) => {
					setInterimText("");
					const clean = txt.trim();
					if (clean) onTranscriptFinal(clean);
				},
				onError: (msg) => {
					setError(msg || "Microphone error. Please check browser permission.");
					setIsListening(false);
					setIsTranscribing(false);
					onListeningChange(false);
					onAudioLevelChange(0);
				},
				onEnd: () => {
					setIsListening(false);
					setIsTranscribing(false);
					setLevel(0);
					onListeningChange(false);
					onAudioLevelChange(0);
				}
			});
			sessionRef.current = session;
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to start microphone capture.");
			setIsListening(false);
			onListeningChange(false);
		}
	};
	const handleInterruptSpeech = () => {
		faizaVoicePlayer.stop((lvl) => {
			setLevel(lvl);
			onAudioLevelChange(lvl);
		});
		onSpeakingChange(false);
	};
	const handleReadLastReply = () => {
		if (!lastAssistantText?.trim()) return;
		setError(null);
		faizaVoicePlayer.unlockAudio();
		faizaVoicePlayer.speak({
			text: lastAssistantText,
			voiceId: voiceName || "Aoede",
			speed: voiceRate || 1,
			onStart: () => onSpeakingChange(true),
			onLevel: (lvl) => {
				setLevel(lvl);
				onAudioLevelChange(lvl);
			},
			onEnd: () => {
				onSpeakingChange(false);
				setLevel(0);
				onAudioLevelChange(0);
			},
			onError: (msg) => {
				setError(msg || "Voice playback failed.");
				onSpeakingChange(false);
			}
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 backdrop-blur-md space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "text-sm font-semibold text-slate-100",
					children: "Voice Consultation"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-400",
					children: "Speak in Bengali or English. Tap the button to start or interrupt speech."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
					"aria-label": "Voice language",
					value: language,
					onChange: (e) => onLanguageChange(e.target.value),
					className: "rounded-lg border border-cyan-400/20 bg-[#060D1A] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400/60",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: "auto",
							children: "Auto Detect"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: "en",
							children: "English"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: "bn",
							children: "বাংলা (Bengali)"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: "banglish",
							children: "Banglish"
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex items-center gap-1.5 h-8 px-3 rounded-xl border border-cyan-400/15 bg-[#060D1A]/75",
				children: Array.from({ length: 18 }).map((_, idx) => {
					const factor = .35 + idx * 7 % 10 / 14;
					const activeHeight = isListening || isSpeaking ? Math.max(4, Math.round(6 + level * 22 * factor)) : 4;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: `flex-1 rounded-full transition-[height,background-color] duration-100 ${isListening ? "bg-sky-400/85" : isSpeaking ? "bg-teal-300/85" : "bg-slate-700/70"}`,
						style: { height: `${activeHeight}px` }
					}, idx);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => void toggleListening(),
					className: `inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors whitespace-nowrap ${isListening ? "border border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30" : "border border-cyan-400/40 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30"}`,
					children: [isListening ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "h-4 w-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "h-4 w-4" }), isListening ? "Stop Listening" : isTranscribing ? "Transcribing…" : "Start Voice Input"]
				}), isSpeaking ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: handleInterruptSpeech,
					className: "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 text-sm font-medium text-amber-100 hover:bg-amber-500/25 whitespace-nowrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "h-3.5 w-3.5 fill-current" }), "Stop Speaking"]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					disabled: !lastAssistantText?.trim(),
					onClick: handleReadLastReply,
					className: "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-teal-400/30 bg-teal-500/15 px-4 text-sm font-medium text-teal-100 hover:bg-teal-500/25 disabled:opacity-40 whitespace-nowrap",
					children: [lastAssistantText?.trim() ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "h-4 w-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "h-4 w-4" }), "Read Last Reply"]
				})]
			}),
			interimText && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				dir: "auto",
				className: "rounded-lg border border-sky-400/20 bg-sky-950/35 px-3 py-2 text-xs text-sky-100",
				children: interimText
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "rounded-lg border border-rose-400/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200",
				children: error
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-[11px] leading-relaxed text-slate-500",
				children: "Active only while you press the button — background listening and offline wake-word activation are not supported in this build."
			})
		]
	});
};
// src/components/Doctor/HealthProfilePanel.tsx
var HealthProfilePanel = ({ profile, onProfileChange }) => {
	const [draft, setDraft] = (0, import_react.useState)(profile);
	const [saving, setSaving] = (0, import_react.useState)(false);
	const [deleting, setDeleting] = (0, import_react.useState)(false);
	const [confirmDelete, setConfirmDelete] = (0, import_react.useState)(false);
	const [notice, setNotice] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		setDraft(profile);
	}, [profile]);
	const handleSave = async (e) => {
		e.preventDefault();
		setSaving(true);
		setError(null);
		setNotice(null);
		try {
			onProfileChange(await doctorClient.saveProfile(draft));
			setNotice("Health profile saved.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to save health profile.");
		} finally {
			setSaving(false);
		}
	};
	const handleDelete = async () => {
		setDeleting(true);
		setError(null);
		setNotice(null);
		try {
			await doctorClient.deleteProfile();
			setDraft({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
			onProfileChange({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
			setConfirmDelete(false);
			setNotice("Health profile deleted.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to delete health profile.");
		} finally {
			setDeleting(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
		onSubmit: (e) => void handleSave(e),
		className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "h-5 w-5 text-teal-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-sm font-semibold text-slate-100",
					children: "Optional Health Profile"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-400",
					children: "Provide only what helps tailor educational answers. You can edit or delete this anytime."
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "hp-age",
						className: "text-xs font-medium text-slate-300",
						children: "Age"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id: "hp-age",
						type: "text",
						value: draft.age,
						onChange: (e) => setDraft({
							...draft,
							age: e.target.value
						}),
						placeholder: "e.g., 28",
						className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "hp-lang",
						className: "text-xs font-medium text-slate-300",
						children: "Preferred language"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
						id: "hp-lang",
						value: draft.preferredLanguage,
						onChange: (e) => setDraft({
							...draft,
							preferredLanguage: e.target.value
						}),
						className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-cyan-400/55",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "auto",
								children: "Auto Detect"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "en",
								children: "English"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "bn",
								children: "বাংলা (Bengali)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "banglish",
								children: "Banglish"
							})
						]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					htmlFor: "hp-allergies",
					className: "text-xs font-medium text-slate-300",
					children: "Known allergies"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					id: "hp-allergies",
					dir: "auto",
					type: "text",
					value: draft.allergies,
					onChange: (e) => setDraft({
						...draft,
						allergies: e.target.value
					}),
					placeholder: "e.g., Penicillin, peanuts, dust",
					className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					htmlFor: "hp-meds",
					className: "text-xs font-medium text-slate-300",
					children: "Current medications"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
					id: "hp-meds",
					dir: "auto",
					rows: 2,
					value: draft.currentMedications,
					onChange: (e) => setDraft({
						...draft,
						currentMedications: e.target.value
					}),
					placeholder: "List any medicines or supplements you take regularly",
					className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					htmlFor: "hp-history",
					className: "text-xs font-medium text-slate-300",
					children: "Relevant medical history"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
					id: "hp-history",
					dir: "auto",
					rows: 2,
					value: draft.medicalHistory,
					onChange: (e) => setDraft({
						...draft,
						medicalHistory: e.target.value
					}),
					placeholder: "e.g., asthma, high blood pressure, diabetes",
					className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					htmlFor: "hp-notes",
					className: "text-xs font-medium text-slate-300",
					children: "Important notes"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
					id: "hp-notes",
					dir: "auto",
					rows: 2,
					value: draft.notes,
					onChange: (e) => setDraft({
						...draft,
						notes: e.target.value
					}),
					placeholder: "Any preferences or notes for Doctor Mode",
					className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
				})]
			}),
			notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "rounded-lg border border-emerald-400/30 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200",
				children: notice
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "rounded-lg border border-rose-400/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200",
				children: error
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2 pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "submit",
					disabled: saving,
					className: "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-5 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-50 transition-colors",
					children: [saving ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "h-4 w-4" }), "Save Profile"]
				}), !confirmDelete ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setConfirmDelete(true),
					className: "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), "Delete Profile"]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: deleting,
						onClick: () => void handleDelete(),
						className: "rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50",
						children: deleting ? "Deleting…" : "Confirm Delete"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setConfirmDelete(false),
						className: "rounded-lg border border-slate-600 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800",
						children: "Cancel"
					})]
				})]
			})
		]
	});
};
// src/components/Doctor/MedicalHistoryPanel.tsx
var MedicalHistoryPanel = ({ sessions, activeSessionId, onSelectSession, onHistoryChanged }) => {
	const [confirmClear, setConfirmClear] = (0, import_react.useState)(false);
	const [busyId, setBusyId] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)(null);
	const handleDeleteOne = async (id) => {
		setBusyId(id);
		setError(null);
		try {
			await doctorClient.deleteSession(id);
			onHistoryChanged(sessions.filter((s) => s.id !== id));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to delete consultation.");
		} finally {
			setBusyId(null);
		}
	};
	const handleClearAll = async () => {
		setBusyId("all");
		setError(null);
		try {
			await doctorClient.clearHistory();
			onHistoryChanged([]);
			setConfirmClear(false);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to clear history.");
		} finally {
			setBusyId(null);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { className: "h-5 w-5 text-cyan-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-sm font-semibold text-slate-100",
							children: "Consultation History"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-slate-400",
							children: [
								sessions.length,
								" saved session",
								sessions.length === 1 ? "" : "s"
							]
						})] })]
					}),
					sessions.length > 0 && !confirmClear && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setConfirmClear(true),
						className: "inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), "Clear All"]
					}),
					confirmClear && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: busyId === "all",
							onClick: () => void handleClearAll(),
							className: "rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50",
							children: busyId === "all" ? "Clearing…" : "Confirm Clear"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setConfirmClear(false),
							className: "rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800",
							children: "Cancel"
						})]
					})
				]
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200",
				children: error
			}),
			sessions.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-4 py-8 text-center",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-slate-300",
					children: "No saved consultations yet"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 text-xs text-slate-500",
					children: "Conversations appear here when history saving is enabled in Settings."
				})]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-2",
				children: sessions.map((session) => {
					const isActive = session.id === activeSessionId;
					const topicLabel = DOCTOR_TOPICS.find((t) => t.id === session.topic)?.label || "General Wellness";
					const dateLabel = new Date(session.updatedAt).toLocaleDateString(void 0, {
						month: "short",
						day: "numeric"
					});
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${isActive ? "border-cyan-400/50 bg-cyan-500/15" : "border-cyan-400/15 bg-[#060D1A]/75 hover:border-cyan-400/35"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onSelectSession(session),
							className: "min-w-0 flex-1 text-left",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquare, { className: "h-3.5 w-3.5 shrink-0 text-cyan-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									dir: "auto",
									className: "truncate text-xs font-medium text-slate-100",
									children: session.title
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-1 text-[11px] text-slate-400",
								children: [
									topicLabel,
									" · ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono tabular-nums",
										children: session.messages.length
									}),
									" msgs ·",
									" ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono tabular-nums",
										children: dateLabel
									})
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: busyId === session.id,
							"aria-label": `Delete ${session.title}`,
							onClick: () => void handleDeleteOne(session.id),
							className: "rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-40",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-4 w-4" })
						})]
					}, session.id);
				})
			})
		]
	});
};
// src/components/Doctor/MedicalImagePanel.tsx
var MedicalImagePanel = ({ language, onCharacterStateChange, onEmergencyChange }) => {
	const [file, setFile] = (0, import_react.useState)(null);
	const [question, setQuestion] = (0, import_react.useState)("");
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [result, setResult] = (0, import_react.useState)(null);
	const inputRef = (0, import_react.useRef)(null);
	const handleFile = (picked) => {
		if (!picked) return;
		if (![
			"image/png",
			"image/jpeg",
			"image/webp"
		].includes(picked.type)) {
			setError("Upload a PNG, JPG, or WebP image file.");
			return;
		}
		if (picked.size > 8388608) {
			setError("Image must be 8 MB or smaller.");
			return;
		}
		setError(null);
		const reader = new FileReader();
		reader.onload = () => {
			const dataUrl = typeof reader.result === "string" ? reader.result : "";
			const base64Data = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
			setFile({
				fileName: picked.name,
				mimeType: picked.type,
				base64Data,
				previewUrl: dataUrl
			});
		};
		reader.readAsDataURL(picked);
	};
	const handleAnalyze = async () => {
		if (!file) return;
		setError(null);
		setLoading(true);
		onCharacterStateChange("ANALYZING");
		try {
			const data = await doctorClient.analyzeImage({
				fileName: file.fileName,
				mimeType: file.mimeType,
				base64Data: file.base64Data,
				question: question.trim() || void 0,
				language
			});
			setResult(data);
			if (data.emergency?.isEmergency) onEmergencyChange(data.emergency);
			onCharacterStateChange("SUCCESS");
			setTimeout(() => onCharacterStateChange("IDLE"), 1500);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to review this image.");
			onCharacterStateChange("ERROR");
		} finally {
			setLoading(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, { className: "h-5 w-5 text-cyan-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-sm font-semibold text-slate-100",
						children: "Medical Image Information"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400",
						children: "Cautious educational observations for documents, skin photos, or health-related images. Never a definitive diagnosis."
					})] })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					ref: inputRef,
					type: "file",
					accept: "image/png,image/jpeg,image/webp",
					className: "hidden",
					onChange: (e) => {
						handleFile(e.target.files?.[0] || null);
						e.target.value = "";
					}
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					role: "button",
					tabIndex: 0,
					onClick: () => inputRef.current?.click(),
					onKeyDown: (e) => {
						if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
					},
					className: "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-cyan-400/35 bg-[#060D1A]/75 p-6 text-center hover:border-cyan-400/60 transition-colors",
					children: file ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: file.previewUrl,
						alt: "Selected upload preview",
						className: "max-h-44 w-auto rounded-lg object-contain border border-cyan-400/20"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs text-slate-300",
						children: [file.fileName, " · Tap to replace"]
					})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "h-7 w-7 text-cyan-300" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm font-medium text-slate-200",
							children: "Select a health image to observe"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-400",
							children: "PNG · JPG · WebP (max 8 MB, not saved on server)"
						})
					] })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					dir: "auto",
					type: "text",
					value: question,
					onChange: (e) => setQuestion(e.target.value),
					placeholder: "Optional question about this image…",
					className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
				}),
				error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200",
					children: error
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					disabled: !file || loading,
					onClick: () => void handleAnalyze(),
					className: "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-4 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-45 transition-colors",
					children: [loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, { className: "h-4 w-4" }), loading ? "Observing image…" : "Get Educational Observations"]
				})
			]
		}), result && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "space-y-3 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5",
			children: [
				result.emergency?.isEmergency && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalEmergencyBanner, { emergency: result.emergency }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "text-sm font-semibold text-cyan-200",
					children: result.category
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					dir: "auto",
					className: "mt-1 text-xs leading-relaxed text-slate-200",
					children: result.summary
				})] }),
				result.observations.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-slate-200",
						children: "Visible Observations"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "list-disc pl-4 space-y-1 text-xs text-slate-300",
						children: result.observations.map((o, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							dir: "auto",
							children: o
						}, i))
					})]
				}),
				result.whatToWatchFor.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-amber-400/25 bg-amber-950/20 p-3 space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-amber-200",
						children: "What to Watch For"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "list-disc pl-4 space-y-1 text-xs text-amber-100/90",
						children: result.whatToWatchFor.map((w, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							dir: "auto",
							children: w
						}, i))
					})]
				}),
				result.questionsForDoctor.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-teal-400/20 bg-[#060D1A]/75 p-3 space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-teal-300",
						children: "Questions for a Doctor"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "list-disc pl-4 space-y-1 text-xs text-slate-200",
						children: result.questionsForDoctor.map((q, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							dir: "auto",
							children: q
						}, i))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400",
					children: result.disclaimer
				})
			]
		})]
	});
};
// src/components/Doctor/MedicalInsightsPanel.tsx
var MedicalInsightsPanel = ({ activeTopic, profile, sessionCount, saveHistory, onNavigateTab }) => {
	const topicLabel = DOCTOR_TOPICS.find((t) => t.id === activeTopic)?.label || "General Wellness";
	const hasProfileData = Boolean(profile.age || profile.medicalHistory || profile.allergies || profile.currentMedications);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl border border-rose-400/25 bg-[#0B162B]/90 p-4 space-y-2.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-semibold text-rose-200",
							children: "Emergency Care"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-mono text-xs tabular-nums text-rose-300",
							children: "BD · 999"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs leading-relaxed text-slate-300",
						children: "For severe chest pain, breathing trouble, stroke signs, unconsciousness, heavy bleeding, or poisoning, seek care right away."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
						href: "tel:999",
						className: "inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneCall, { className: "h-3.5 w-3.5" }), "Call Emergency 999"]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-semibold uppercase tracking-wider text-slate-300",
						children: "Quick Tools"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] text-cyan-300",
						children: topicLabel
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onNavigateTab("symptoms"),
							className: "flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stethoscope, { className: "h-4 w-4 shrink-0 text-cyan-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Symptom Assistant" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onNavigateTab("reports"),
							className: "flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "h-4 w-4 shrink-0 text-teal-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Analyze Lab Report" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onNavigateTab("medicines"),
							className: "flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pill, { className: "h-4 w-4 shrink-0 text-sky-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Medicine Reference" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onNavigateTab("history"),
							className: "flex items-center gap-2.5 rounded-xl border border-cyan-400/15 bg-[#060D1A]/70 px-3 py-2.5 text-left text-xs text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 transition-colors",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { className: "h-4 w-4 shrink-0 text-cyan-300" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "flex-1",
									children: "Consultation History"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[11px] tabular-nums text-slate-400",
									children: sessionCount
								})
							]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 space-y-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "h-4 w-4 text-teal-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-semibold text-slate-200",
							children: "Health Profile"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onNavigateTab("profile"),
						className: "text-[11px] text-cyan-300 hover:underline",
						children: hasProfileData ? "Edit" : "Add"
					})]
				}), hasProfileData ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
					className: "space-y-1.5 text-xs",
					children: [
						profile.age && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
								className: "text-slate-400",
								children: "Age"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
								className: "font-mono tabular-nums text-slate-200",
								children: profile.age
							})]
						}),
						profile.allergies && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
							className: "text-slate-400",
							children: "Allergies"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
							className: "truncate text-slate-200",
							children: profile.allergies
						})] }),
						profile.currentMedications && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
							className: "text-slate-400",
							children: "Medications"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
							className: "truncate text-slate-200",
							children: profile.currentMedications
						})] })
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-400",
					children: "Optional. Add allergies, age, or current medicines for better educational context."
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl border border-cyan-400/15 bg-[#060D1A]/75 p-4 space-y-1.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-xs font-medium text-teal-300",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Privacy & Safety" })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] leading-relaxed text-slate-400",
						children: "Educational guidance only — not a medical diagnosis or prescription. Uploaded lab files and images are never saved on the server."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-[11px] text-slate-500",
						children: ["History saving: ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-slate-300",
							children: saveHistory ? "On" : "Off"
						})]
					})
				]
			})
		]
	});
};
// src/components/Doctor/MedicalReportAnalyzer.tsx
var FLAG_STYLES = {
	HIGH: "text-rose-300 font-semibold",
	LOW: "text-amber-300 font-semibold",
	ABNORMAL: "text-rose-300 font-semibold",
	NORMAL: "text-emerald-300",
	UNKNOWN: "text-slate-400"
};
var MedicalReportAnalyzer = ({ language, onCharacterStateChange, onEmergencyChange }) => {
	const [selectedFile, setSelectedFile] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [report, setReport] = (0, import_react.useState)(null);
	const inputRef = (0, import_react.useRef)(null);
	const handleFile = (file) => {
		if (!file) return;
		if (![
			"application/pdf",
			"image/png",
			"image/jpeg",
			"image/webp"
		].includes(file.type)) {
			setError("Unsupported file. Please select a PDF, PNG, JPG, or WebP report.");
			return;
		}
		if (file.size > 8388608) {
			setError("File exceeds the 8 MB limit.");
			return;
		}
		setError(null);
		const reader = new FileReader();
		reader.onload = () => {
			const dataUrl = typeof reader.result === "string" ? reader.result : "";
			const base64Data = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
			setSelectedFile({
				fileName: file.name,
				mimeType: file.type,
				base64Data,
				sizeKb: Math.max(1, Math.round(file.size / 1024))
			});
		};
		reader.readAsDataURL(file);
	};
	const handleAnalyze = async () => {
		if (!selectedFile) return;
		setError(null);
		setLoading(true);
		onCharacterStateChange("ANALYZING");
		try {
			const data = await doctorClient.analyzeReport({
				fileName: selectedFile.fileName,
				mimeType: selectedFile.mimeType,
				base64Data: selectedFile.base64Data,
				language
			});
			setReport(data);
			if (data.emergency?.isEmergency) onEmergencyChange(data.emergency);
			onCharacterStateChange("SUCCESS");
			setTimeout(() => onCharacterStateChange("IDLE"), 1500);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to analyze this health report.");
			onCharacterStateChange("ERROR");
		} finally {
			setLoading(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "h-5 w-5 text-teal-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-sm font-semibold text-slate-100",
						children: "Health Report Analyzer"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400",
						children: "Upload a lab report (PDF, PNG, JPG, or WebP up to 8 MB). Raw files are never stored on the server."
					})] })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					ref: inputRef,
					type: "file",
					accept: "application/pdf,image/png,image/jpeg,image/webp",
					className: "hidden",
					onChange: (e) => {
						handleFile(e.target.files?.[0] || null);
						e.target.value = "";
					}
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					role: "button",
					tabIndex: 0,
					onClick: () => inputRef.current?.click(),
					onKeyDown: (e) => {
						if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
					},
					onDragOver: (e) => e.preventDefault(),
					onDrop: (e) => {
						e.preventDefault();
						handleFile(e.dataTransfer.files?.[0] || null);
					},
					className: "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/35 bg-[#060D1A]/75 px-4 py-8 text-center hover:border-cyan-400/60 hover:bg-cyan-500/5 transition-colors",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "h-7 w-7 text-cyan-300" }), selectedFile ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm font-medium text-slate-100",
						children: selectedFile.fileName
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "font-mono text-xs tabular-nums text-slate-400",
						children: [selectedFile.sizeKb, " KB · Click to choose a different file"]
					})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm font-medium text-slate-200",
						children: "Drop a lab report here or tap to browse"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400",
						children: "PDF · PNG · JPG · WebP (max 8 MB)"
					})] })]
				}),
				error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200",
					children: error
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					disabled: !selectedFile || loading,
					onClick: () => void handleAnalyze(),
					className: "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-400/45 bg-teal-500/20 px-4 text-sm font-semibold text-teal-50 hover:bg-teal-500/30 disabled:opacity-45 transition-colors",
					children: [loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, { className: "h-4 w-4" }), loading ? "Reading report values…" : "Analyze Report"]
				})
			]
		}), report && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "space-y-4 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5",
			children: [
				report.emergency?.isEmergency && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalEmergencyBanner, { emergency: report.emergency }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/15 pb-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-sm font-semibold text-slate-100",
						children: report.documentType
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400",
						children: report.fileName
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] text-teal-300",
						children: report.savedToHistory ? "Summary saved (consent on)" : "Raw file not stored"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					dir: "auto",
					className: "text-xs leading-relaxed text-slate-200",
					children: report.summary
				}),
				report.abnormalHighlights.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-amber-400/25 bg-amber-950/25 p-3 space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-amber-200",
						children: "Values to Discuss With Your Doctor"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "list-disc pl-4 space-y-1 text-xs text-amber-100/90",
						children: report.abnormalHighlights.map((item, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							dir: "auto",
							children: item
						}, idx))
					})]
				}),
				report.metrics.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "overflow-x-auto rounded-xl border border-cyan-400/15",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
						className: "w-full min-w-[540px] text-left text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
							className: "bg-[#060D1A]/90 text-slate-400 border-b border-cyan-400/15",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "px-3 py-2.5 font-medium",
									children: "Test"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "px-3 py-2.5 font-medium",
									children: "Value"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "px-3 py-2.5 font-medium",
									children: "Printed Range"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "px-3 py-2.5 font-medium",
									children: "Flag"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
									className: "px-3 py-2.5 font-medium",
									children: "Explanation"
								})
							] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
							className: "divide-y divide-cyan-400/10",
							children: report.metrics.map((m, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								className: "bg-[#0B162B]/60",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-3 py-2.5 font-medium text-slate-100",
										children: m.testName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
										className: "px-3 py-2.5 font-mono tabular-nums text-cyan-200 whitespace-nowrap",
										children: [
											m.value,
											" ",
											m.unit
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-3 py-2.5 font-mono tabular-nums text-slate-300 whitespace-nowrap",
										children: m.referenceRange
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: `px-3 py-2.5 whitespace-nowrap ${FLAG_STYLES[m.flag] || "text-slate-400"}`,
										children: m.flag
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										dir: "auto",
										className: "px-3 py-2.5 text-slate-300",
										children: m.plainExplanation
									})
								]
							}, idx))
						})]
					})
				}),
				report.questionsForDoctor.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-cyan-200",
						children: "Questions to Ask Your Doctor"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "list-disc pl-4 space-y-1 text-xs text-slate-200",
						children: report.questionsForDoctor.map((q, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							dir: "auto",
							children: q
						}, idx))
					})]
				}),
				report.limitations.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-[11px] text-slate-400 space-y-0.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-medium text-slate-300",
							children: "Limitations:"
						}),
						" ",
						report.limitations.join(" · ")
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400",
					children: report.disclaimer
				})
			]
		})]
	});
};
// src/components/Doctor/MedicineInfoPanel.tsx
var MedicineInfoPanel = ({ language, onCharacterStateChange }) => {
	const [query, setQuery] = (0, import_react.useState)("");
	const [labelText, setLabelText] = (0, import_react.useState)("");
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [info, setInfo] = (0, import_react.useState)(null);
	const handleLookup = async (e) => {
		e.preventDefault();
		if (!query.trim() && !labelText.trim()) {
			setError("Enter a medicine name or paste prescription label text.");
			return;
		}
		setError(null);
		setLoading(true);
		onCharacterStateChange("THINKING");
		try {
			const data = await doctorClient.lookupMedicine({
				query: query.trim(),
				labelText: labelText.trim() || void 0,
				language
			});
			setInfo(data);
			onCharacterStateChange("SUCCESS");
			setTimeout(() => onCharacterStateChange("IDLE"), 1400);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to retrieve medicine information.");
			onCharacterStateChange("ERROR");
		} finally {
			setLoading(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			onSubmit: (e) => void handleLookup(e),
			className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pill, { className: "h-5 w-5 text-sky-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-sm font-semibold text-slate-100",
						children: "Medicine Information Center"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400",
						children: "Educational overview of uses, side effects, warnings, and labels. Never prescribes or changes dosages."
					})] })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "med-query",
						className: "text-xs font-medium text-slate-300",
						children: "Medicine or generic name"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "med-query",
							dir: "auto",
							type: "text",
							value: query,
							onChange: (e) => setQuery(e.target.value),
							placeholder: "e.g., Paracetamol, Omeprazole, Metformin",
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] pl-9 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "med-label",
						className: "text-xs font-medium text-slate-300",
						children: "Prescription label instructions to explain (optional)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
						id: "med-label",
						dir: "auto",
						rows: 2,
						value: labelText,
						onChange: (e) => setLabelText(e.target.value),
						placeholder: "Paste text written on a medicine strip or label to understand medical abbreviations…",
						className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
					})]
				}),
				error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200",
					children: error
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "submit",
					disabled: loading,
					className: "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-400/45 bg-sky-500/20 px-4 text-sm font-semibold text-sky-50 hover:bg-sky-500/30 disabled:opacity-50 transition-colors",
					children: [loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "h-4 w-4" }), loading ? "Looking up reference…" : "Search Medicine Info"]
				})
			]
		}), info && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "space-y-4 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "border-b border-cyan-400/15 pb-3 space-y-0.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-base font-semibold text-slate-100",
						children: info.medicineName
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs text-cyan-300",
						children: [
							"Generic: ",
							info.genericName,
							info.drugClass ? ` · ${info.drugClass}` : ""
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
					children: [
						info.commonUses.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "text-xs font-semibold text-cyan-200",
								children: "Common Uses"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "list-disc pl-4 space-y-1 text-xs text-slate-200",
								children: info.commonUses.map((u, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
									dir: "auto",
									children: u
								}, i))
							})]
						}),
						info.commonSideEffects.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "text-xs font-semibold text-slate-200",
								children: "Possible Side Effects"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "list-disc pl-4 space-y-1 text-xs text-slate-300",
								children: info.commonSideEffects.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
									dir: "auto",
									children: s
								}, i))
							})]
						}),
						info.seriousWarnings.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-rose-400/25 bg-rose-950/25 p-3 space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "text-xs font-semibold text-rose-300",
								children: "Warnings & Precautions"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "list-disc pl-4 space-y-1 text-xs text-rose-100/90",
								children: info.seriousWarnings.map((w, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
									dir: "auto",
									children: w
								}, i))
							})]
						}),
						info.interactions.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-amber-400/25 bg-amber-950/20 p-3 space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "text-xs font-semibold text-amber-200",
								children: "Possible Interactions"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "list-disc pl-4 space-y-1 text-xs text-amber-100/90",
								children: info.interactions.map((x, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
									dir: "auto",
									children: x
								}, i))
							})]
						})
					]
				}),
				info.labelGuidance.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-teal-400/20 bg-[#060D1A]/75 p-3 space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-teal-300",
						children: "Label Explanation"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "list-disc pl-4 space-y-1 text-xs text-slate-200",
						children: info.labelGuidance.map((g, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							dir: "auto",
							children: g
						}, i))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-[11px] text-slate-400",
					children: ["Source note: ", info.sourceNote]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400",
					children: info.disclaimer
				})
			]
		})]
	});
};
// src/components/Doctor/SymptomChecker.tsx
var BODY_LOCATIONS = [
	"Head / Face",
	"Eyes / Ears / Throat",
	"Chest / Heart",
	"Lungs / Breathing",
	"Stomach / Abdomen",
	"Back / Joints",
	"Skin / Hair",
	"Whole Body / General"
];
var COMMON_SYMPTOMS = [
	"Fever",
	"Headache",
	"Cough",
	"Sore throat",
	"Fatigue",
	"Dizziness",
	"Nausea",
	"Stomach pain",
	"Skin rash",
	"Body ache",
	"Chest pain",
	"Shortness of breath",
	"Loss of appetite",
	"Insomnia"
];
var DURATIONS = [
	"Started today",
	"1–2 days",
	"3–7 days",
	"1–2 weeks",
	"More than 2 weeks"
];
var SymptomChecker = ({ language, onCharacterStateChange, onEmergencyChange }) => {
	const [selectedSymptoms, setSelectedSymptoms] = (0, import_react.useState)([]);
	const [customSymptom, setCustomSymptom] = (0, import_react.useState)("");
	const [bodyLocation, setBodyLocation] = (0, import_react.useState)("Whole Body / General");
	const [duration, setDuration] = (0, import_react.useState)("1–2 days");
	const [severity, setSeverity] = (0, import_react.useState)(4);
	const [additionalNotes, setAdditionalNotes] = (0, import_react.useState)("");
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [result, setResult] = (0, import_react.useState)(null);
	const toggleSymptom = (symptom) => {
		setSelectedSymptoms((prev) => prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]);
	};
	const handleAnalyze = async (e) => {
		e.preventDefault();
		if (selectedSymptoms.length === 0 && !customSymptom.trim()) {
			setError("Select at least one symptom or describe what you are feeling.");
			return;
		}
		const instant = detectMedicalEmergency([
			...selectedSymptoms,
			customSymptom,
			additionalNotes
		].join(" "));
		if (instant.isEmergency) onEmergencyChange(instant);
		setError(null);
		setLoading(true);
		onCharacterStateChange("ANALYZING");
		try {
			const analysis = await doctorClient.analyzeSymptoms({
				symptoms: selectedSymptoms,
				customSymptom,
				bodyLocation,
				duration,
				severity,
				additionalNotes,
				language
			});
			setResult(analysis);
			if (analysis.emergency?.isEmergency) onEmergencyChange(analysis.emergency);
			onCharacterStateChange("SUCCESS");
			setTimeout(() => onCharacterStateChange("IDLE"), 1500);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to review symptoms right now.");
			onCharacterStateChange("ERROR");
		} finally {
			setLoading(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			onSubmit: (e) => void handleAnalyze(e),
			className: "rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stethoscope, { className: "h-5 w-5 text-cyan-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-sm font-semibold text-slate-100",
						children: "Symptom Information Assistant"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-400",
						children: "Educational possibilities and care guidance — not a confirmed diagnosis."
					})] })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "text-xs font-medium text-slate-300",
						children: "Select symptoms"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-2",
						children: COMMON_SYMPTOMS.map((symptom) => {
							const active = selectedSymptoms.includes(symptom);
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => toggleSymptom(symptom),
								className: `rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${active ? "border-cyan-400/60 bg-cyan-500/25 text-cyan-50" : "border-cyan-400/15 bg-[#060D1A]/80 text-slate-300 hover:border-cyan-400/35"}`,
								children: symptom
							}, symptom);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "symptom-location",
							className: "text-xs font-medium text-slate-300",
							children: "Body location"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							id: "symptom-location",
							value: bodyLocation,
							onChange: (e) => setBodyLocation(e.target.value),
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-cyan-400/55",
							children: BODY_LOCATIONS.map((loc) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: loc,
								children: loc
							}, loc))
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "symptom-duration",
							className: "text-xs font-medium text-slate-300",
							children: "Duration"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							id: "symptom-duration",
							value: duration,
							onChange: (e) => setDuration(e.target.value),
							className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-cyan-400/55",
							children: DURATIONS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: d,
								children: d
							}, d))
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "symptom-severity",
								className: "font-medium text-slate-300",
								children: "Severity level"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-cyan-300",
								children: [severity, " / 10"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "symptom-severity",
							type: "range",
							min: 1,
							max: 10,
							value: severity,
							onChange: (e) => setSeverity(Number(e.target.value)),
							className: "w-full accent-cyan-400"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-[10px] text-slate-500",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mild" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Moderate" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Severe" })
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "symptom-custom",
						className: "text-xs font-medium text-slate-300",
						children: "Additional symptom details (English / বাংলা / Banglish)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
						id: "symptom-custom",
						dir: "auto",
						rows: 2,
						value: customSymptom,
						onChange: (e) => setCustomSymptom(e.target.value),
						placeholder: "Describe any other symptoms or triggers…",
						className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "symptom-notes",
						className: "text-xs font-medium text-slate-300",
						children: "Helpful context (optional)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id: "symptom-notes",
						dir: "auto",
						type: "text",
						value: additionalNotes,
						onChange: (e) => setAdditionalNotes(e.target.value),
						placeholder: "e.g., started after travel, worse at night",
						className: "w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
					})]
				}),
				error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200",
					children: error
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "submit",
					disabled: loading,
					className: "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-4 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-50 transition-colors",
					children: [loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "h-4 w-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stethoscope, { className: "h-4 w-4" }), loading ? "Reviewing symptoms…" : "Review Symptoms"]
				})
			]
		}), result && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "space-y-3 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5",
			children: [
				result.emergency?.isEmergency && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalEmergencyBanner, { emergency: result.emergency }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					dir: "auto",
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-sm font-semibold text-cyan-200",
						children: "Summary"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs leading-relaxed text-slate-200",
						children: result.summary
					})]
				}),
				result.possibleExplanations.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold uppercase tracking-wider text-slate-300",
						children: "Possible Explanations (Not a Diagnosis)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 gap-2",
						children: result.possibleExplanations.map((item, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							dir: "auto",
							className: "rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-semibold text-slate-100",
									children: item.condition
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-300",
									children: item.whyItFits
								}),
								item.generalNote && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-teal-300/90",
									children: item.generalNote
								})
							]
						}, i))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
					children: [result.recommendedNextSteps.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-xl border border-teal-400/20 bg-[#060D1A]/70 p-3 space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
							className: "text-xs font-semibold text-teal-300",
							children: "Recommended Next Steps"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
							className: "space-y-1 text-xs text-slate-200 list-disc pl-4",
							children: result.recommendedNextSteps.map((step, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
								dir: "auto",
								children: step
							}, i))
						})]
					}), result.whenToSeekUrgentCare.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-xl border border-rose-400/25 bg-rose-950/25 p-3 space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
							className: "text-xs font-semibold text-rose-300",
							children: "When to Seek Urgent Care"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
							className: "space-y-1 text-xs text-rose-100/90 list-disc pl-4",
							children: result.whenToSeekUrgentCare.map((warn, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
								dir: "auto",
								children: warn
							}, i))
						})]
					})]
				}),
				result.relatedSymptomsToCheck.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
						className: "text-xs font-semibold text-slate-300",
						children: "Related Symptoms to Note"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						dir: "auto",
						className: "text-xs text-slate-300",
						children: result.relatedSymptomsToCheck.join(" · ")
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400",
					children: result.disclaimer
				})
			]
		})]
	});
};
// src/pages/Doctor/DoctorModePage.tsx
var NAV_ITEMS = [
	{
		id: "consult",
		label: "Consult",
		icon: MessageSquare
	},
	{
		id: "symptoms",
		label: "Symptoms",
		icon: Stethoscope
	},
	{
		id: "reports",
		label: "Lab Reports",
		icon: FileText
	},
	{
		id: "medicines",
		label: "Medicines",
		icon: Pill
	},
	{
		id: "image",
		label: "Image Info",
		icon: Image
	},
	{
		id: "voice",
		label: "Voice",
		icon: Mic
	},
	{
		id: "profile",
		label: "Health Profile",
		icon: UserCheck
	},
	{
		id: "history",
		label: "History",
		icon: ClipboardList
	},
	{
		id: "settings",
		label: "Settings",
		icon: Settings2
	}
];
var THEME_BG = {
	clinical_cyan: "bg-[#060D1A] bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.12),transparent_60%)]",
	deep_navy: "bg-[#040914] bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.10),transparent_62%)]",
	teal_hud: "bg-[#051117] bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.14),transparent_60%)]"
};
function makeSessionId() {
	return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
var DoctorModePage = () => {
	const { setActivePage, setAvatarMode } = useFaiza();
	const [activeTab, setActiveTab] = (0, import_react.useState)("consult");
	const [settings, setSettings] = (0, import_react.useState)({ ...DOCTOR_DEFAULT_SETTINGS });
	const [profile, setProfile] = (0, import_react.useState)({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
	const [history, setHistory] = (0, import_react.useState)([]);
	const [sessionId, setSessionId] = (0, import_react.useState)(() => makeSessionId());
	const [messages, setMessages] = (0, import_react.useState)([]);
	const [activeTopic, setActiveTopic] = (0, import_react.useState)("general");
	const [emergency, setEmergency] = (0, import_react.useState)(null);
	const [characterState, setCharacterState] = (0, import_react.useState)("IDLE");
	const [audioLevel, setAudioLevel] = (0, import_react.useState)(0);
	const [isSpeaking, setIsSpeaking] = (0, import_react.useState)(false);
	const [insightsOpenMobile, setInsightsOpenMobile] = (0, import_react.useState)(false);
	const [voicePrompt, setVoicePrompt] = (0, import_react.useState)(null);
	const loadBootstrap = (0, import_react.useCallback)(async () => {
		try {
			const data = await doctorClient.bootstrap();
			setSettings(data.settings);
			setProfile(data.profile);
			setHistory(data.history);
		} catch {}
	}, []);
	(0, import_react.useEffect)(() => {
		loadBootstrap();
	}, [loadBootstrap]);
	const handleSpeakReply = (0, import_react.useCallback)((text) => {
		faizaVoicePlayer.unlockAudio();
		faizaVoicePlayer.speak({
			text,
			voiceId: settings.voiceName || "Aoede",
			speed: settings.voiceRate || 1,
			onStart: () => {
				setIsSpeaking(true);
				setCharacterState("SPEAKING");
			},
			onLevel: (lvl) => setAudioLevel(lvl),
			onEnd: () => {
				setIsSpeaking(false);
				setAudioLevel(0);
				setCharacterState("IDLE");
			},
			onError: () => {
				setIsSpeaking(false);
				setAudioLevel(0);
				setCharacterState("IDLE");
			}
		});
	}, [settings.voiceName, settings.voiceRate]);
	const handleSelectSession = (session) => {
		setSessionId(session.id);
		setMessages(session.messages);
		setActiveTopic(session.topic);
		setActiveTab("consult");
	};
	const handleNewSession = () => {
		setSessionId(makeSessionId());
		setMessages([]);
		setActiveTopic("general");
		setEmergency(null);
		setCharacterState("IDLE");
	};
	const handleVoiceTranscript = (text) => {
		setActiveTab("consult");
		setVoicePrompt({
			id: Date.now(),
			text
		});
	};
	const lastAssistantText = [...messages].reverse().find((m) => m.role === "assistant" && m.content.trim())?.content;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `min-h-screen w-full text-slate-100 ${THEME_BG[settings.theme]} pb-20 lg:pb-6`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "sticky top-0 z-30 border-b border-cyan-400/15 bg-[#060D1A]/85 backdrop-blur-md",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stethoscope, { className: "h-5 w-5 text-cyan-300" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "truncate text-sm sm:text-base font-semibold tracking-tight text-slate-100",
								children: "FAIZA Doctor Mode"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "truncate text-[11px] text-slate-400",
								children: "Educational health guidance · Not a licensed medical diagnosis"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								setAvatarMode("ai_orb");
								setActivePage("hud");
							},
							className: "rounded-lg border border-cyan-400/20 bg-[#0B162B] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/45 whitespace-nowrap",
							children: "Back to HUD"
						})
					})]
				})
			}),
			emergency?.isEmergency && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mx-auto max-w-[1600px] px-4 pt-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalEmergencyBanner, {
					emergency,
					onDismiss: emergency.severity === "CRITICAL" ? void 0 : () => setEmergency(null)
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-auto grid max-w-[1600px] grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_270px] gap-4 px-4 pt-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
						"aria-label": "Doctor Mode navigation",
						className: "hidden lg:block space-y-1",
						children: [NAV_ITEMS.map((item) => {
							const Icon = item.icon;
							const active = activeTab === item.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setActiveTab(item.id),
								className: `flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${active ? "border-cyan-400/45 bg-cyan-500/20 text-cyan-50" : "border-transparent text-slate-300 hover:border-cyan-400/15 hover:bg-[#0B162B]/80 hover:text-slate-100"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: `h-4 w-4 shrink-0 ${active ? "text-cyan-300" : "text-slate-400"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.label })]
							}, item.id);
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-4 rounded-xl border border-cyan-400/15 bg-[#0B162B]/65 p-3 space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 text-[11px] font-medium text-teal-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Note" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] leading-relaxed text-slate-400",
								children: "Character uses subtle breathing, glow, and audio pulse motion rather than facial lip-sync."
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
						className: "min-w-0 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "rounded-2xl border border-cyan-400/20 bg-gradient-to-b from-[#0B162B]/70 to-[#060D1A]/85 px-2 pt-2 backdrop-blur-md",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DoctorCharacter, {
									state: characterState,
									audioLevel,
									sizePercent: settings.characterSize,
									positionX: settings.characterPositionX,
									positionY: settings.characterPositionY,
									animationIntensity: settings.animationIntensity,
									compact: activeTab !== "consult" && activeTab !== "voice"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setInsightsOpenMobile((prev) => !prev),
									className: "flex w-full items-center justify-between rounded-xl border border-cyan-400/20 bg-[#0B162B]/85 px-4 py-2.5 text-xs font-medium text-cyan-100",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Health Insights & Quick Tools" }), insightsOpenMobile ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "h-4 w-4 text-cyan-300" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "h-4 w-4 text-cyan-300" })]
								}), insightsOpenMobile && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "mt-3",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalInsightsPanel, {
										activeTopic,
										profile,
										sessionCount: history.length,
										saveHistory: settings.saveHistory,
										onNavigateTab: (tab) => {
											setActiveTab(tab);
											setInsightsOpenMobile(false);
										}
									})
								})]
							}),
							activeTab === "consult" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DoctorConsultationPanel, {
								sessionId,
								messages,
								language: settings.language,
								saveHistory: settings.saveHistory,
								externalPrompt: voicePrompt,
								onExternalPromptConsumed: () => setVoicePrompt(null),
								onMessagesChange: setMessages,
								onSessionIdChange: setSessionId,
								onTopicDetected: setActiveTopic,
								onEmergencyChange: setEmergency,
								onCharacterStateChange: setCharacterState,
								onNewSession: handleNewSession,
								onHistoryRefresh: () => void loadBootstrap(),
								onSpeakReply: handleSpeakReply,
								autoSpeakReplies: settings.autoSpeakReplies
							}),
							activeTab === "symptoms" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SymptomChecker, {
								language: settings.language,
								onCharacterStateChange: setCharacterState,
								onEmergencyChange: setEmergency
							}),
							activeTab === "reports" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalReportAnalyzer, {
								language: settings.language,
								onCharacterStateChange: setCharacterState,
								onEmergencyChange: setEmergency
							}),
							activeTab === "medicines" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicineInfoPanel, {
								language: settings.language,
								onCharacterStateChange: setCharacterState
							}),
							activeTab === "image" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalImagePanel, {
								language: settings.language,
								onCharacterStateChange: setCharacterState,
								onEmergencyChange: setEmergency
							}),
							activeTab === "voice" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DoctorVoicePanel, {
								language: settings.language,
								voiceName: settings.voiceName,
								voiceRate: settings.voiceRate,
								isSpeaking,
								lastAssistantText,
								onLanguageChange: (lang) => setSettings((s) => ({
									...s,
									language: lang
								})),
								onTranscriptFinal: handleVoiceTranscript,
								onListeningChange: (listening) => setCharacterState(listening ? "LISTENING" : "IDLE"),
								onAudioLevelChange: setAudioLevel,
								onSpeakingChange: (speaking) => {
									setIsSpeaking(speaking);
									setCharacterState(speaking ? "SPEAKING" : "IDLE");
								}
							}),
							activeTab === "profile" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HealthProfilePanel, {
								profile,
								onProfileChange: setProfile
							}),
							activeTab === "history" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalHistoryPanel, {
								sessions: history,
								activeSessionId: sessionId,
								onSelectSession: handleSelectSession,
								onHistoryChanged: setHistory
							}),
							activeTab === "settings" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DoctorSettingsPanel, {
								settings,
								onSettingsChange: setSettings,
								onAllDataDeleted: () => {
									setSettings({ ...DOCTOR_DEFAULT_SETTINGS });
									setProfile({ ...EMPTY_DOCTOR_HEALTH_PROFILE });
									setHistory([]);
									handleNewSession();
								}
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "hidden lg:block",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MedicalInsightsPanel, {
							activeTopic,
							profile,
							sessionCount: history.length,
							saveHistory: settings.saveHistory,
							onNavigateTab: setActiveTab
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				"aria-label": "Mobile Doctor Mode navigation",
				className: "fixed inset-x-0 bottom-0 z-40 border-t border-cyan-400/20 bg-[#060D1A]/95 backdrop-blur-md lg:hidden",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center overflow-x-auto px-2 py-1.5 gap-1",
					children: [NAV_ITEMS.slice(0, 6).map((item) => {
						const Icon = item.icon;
						const active = activeTab === item.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab(item.id),
							className: `flex min-h-[44px] min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${active ? "bg-cyan-500/20 text-cyan-200" : "text-slate-400 hover:text-slate-200"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.label })]
						}, item.id);
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveTab(activeTab === "settings" ? "profile" : "settings"),
						className: `flex min-h-[44px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${activeTab === "settings" || activeTab === "profile" || activeTab === "history" ? "bg-cyan-500/20 text-cyan-200" : "text-slate-400 hover:text-slate-200"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings2, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "More" })]
					})]
				})
			})
		]
	});
};
export { DoctorModePage, DoctorModePage as default };
