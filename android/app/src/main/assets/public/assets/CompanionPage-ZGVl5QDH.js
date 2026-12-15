import { W as __toESM, a as require_jsx_runtime, i as useFaiza, t as createLucideIcon, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { $t as ArrowUpRight, B as Sparkles, C as ChatComposer, Ct as Heart, Dt as Flame, H as SlidersVertical, Jt as Brain, L as Sun, Lt as Compass, Xt as BookOpen, Z as RefreshCw, b as ChatStream, i as HologramStage, nt as PhoneCall, o as SAVAGE_AVATAR_FALLBACK_SRC, p as getSavageIntensityMeta, pt as MessageSquarePlus, qt as Briefcase, s as SAVAGE_AVATAR_IMAGE_SRC } from "./index-BuE_WB2o.js";
import { t as MessageCircle } from "./message-circle-BhA85_hj.js";
import { t as Save } from "./save-Ci9-RhgI.js";
import { t as Power } from "./power-D2UX13wx.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Coffee = createLucideIcon("coffee", [
	["path", {
		d: "M10 2v2",
		key: "7u0qdc"
	}],
	["path", {
		d: "M14 2v2",
		key: "6buw04"
	}],
	["path", {
		d: "M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1",
		key: "pwadti"
	}],
	["path", {
		d: "M6 2v2",
		key: "colzsn"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Feather = createLucideIcon("feather", [
	["path", {
		d: "M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z",
		key: "18jl4k"
	}],
	["path", {
		d: "M16 8 2 22",
		key: "vp34q"
	}],
	["path", {
		d: "M17.5 15H9",
		key: "1oz8nu"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Laugh = createLucideIcon("laugh", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["path", {
		d: "M18 13a6 6 0 0 1-6 5 6 6 0 0 1-6-5h12Z",
		key: "b2q4dd"
	}],
	["line", {
		x1: "9",
		x2: "9.01",
		y1: "9",
		y2: "9",
		key: "yxxnd0"
	}],
	["line", {
		x1: "15",
		x2: "15.01",
		y1: "9",
		y2: "9",
		key: "1p4y9e"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Target = createLucideIcon("target", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["circle", {
		cx: "12",
		cy: "12",
		r: "6",
		key: "1vlfrh"
	}],
	["circle", {
		cx: "12",
		cy: "12",
		r: "2",
		key: "1c9p78"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Wind = createLucideIcon("wind", [
	["path", {
		d: "M12.8 19.6A2 2 0 1 0 14 16H2",
		key: "148xed"
	}],
	["path", {
		d: "M17.5 8a2.5 2.5 0 1 1 2 4H2",
		key: "1u4tom"
	}],
	["path", {
		d: "M9.8 4.4A2 2 0 1 1 11 8H2",
		key: "75valh"
	}]
]);
// src/components/Savage/SavageMoodCard.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var SavageMoodCard = ({ active, enabled, intensity = 4, onActivateAndOpen, onToggleState, compact = false }) => {
	const [imgSrc, setImgSrc] = (0, import_react.useState)(SAVAGE_AVATAR_IMAGE_SRC);
	const intensityMeta = getSavageIntensityMeta(intensity);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `group relative overflow-hidden rounded-2xl border backdrop-blur-xl transition-all duration-300 ${active ? "border-fuchsia-400/80 bg-gradient-to-br from-[#0A0514] via-[#170726] to-[#1D0719] shadow-[0_0_28px_rgba(217,70,239,0.34),inset_0_0_20px_rgba(244,63,94,0.14)]" : "border-fuchsia-500/30 bg-gradient-to-br from-[#07050E] via-[#12071E] to-[#140614] hover:border-fuchsia-400/65 shadow-[0_8px_24px_rgba(0,0,0,0.55)]"}`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-purple-500 via-fuchsia-400 to-rose-500 opacity-85"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none absolute inset-0 overflow-hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute -right-6 -top-6 w-28 h-28 rounded-full bg-fuchsia-600/20 blur-2xl" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute -left-6 -bottom-6 w-24 h-24 rounded-full bg-rose-600/20 blur-2xl" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute right-12 bottom-3 w-1.5 h-1.5 rounded-full bg-rose-400/80 animate-pulse" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute right-24 top-4 w-1 h-1 rounded-full bg-fuchsia-300/80 animate-pulse" })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `relative z-10 flex items-center gap-3 ${compact ? "p-3" : "p-3.5 sm:p-4"}`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onActivateAndOpen,
					"aria-label": "Open Savage Mode",
					className: `relative shrink-0 rounded-xl border overflow-hidden bg-[#08040F]/90 flex items-end justify-center transition-transform duration-200 group-hover:scale-[1.03] active:scale-[0.98] ${active ? "border-fuchsia-400/75 shadow-[0_0_16px_rgba(232,121,249,0.4)]" : "border-fuchsia-500/35"} ${compact ? "w-14 h-16" : "w-16 h-20 sm:w-[72px] sm:h-[88px]"}`,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						"aria-hidden": "true",
						className: "pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_65%,rgba(192,38,211,0.34),rgba(244,63,94,0.14)_55%,transparent_80%)]"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: imgSrc,
						alt: "FAIZA Savage Mode character",
						onError: () => {
							if (imgSrc !== "/assets/faiza-savage-character.png") setImgSrc(SAVAGE_AVATAR_FALLBACK_SRC);
						},
						className: "relative z-10 w-full h-full object-contain select-none pointer-events-none"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex-1 min-w-0 space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-sm leading-none",
									"aria-hidden": "true",
									children: "🔥"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "font-display text-sm sm:text-[15px] font-bold tracking-wide text-white truncate",
									children: "SAVAGE MODE"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border shrink-0 ${active ? "border-rose-400/70 bg-rose-500/20 text-rose-200" : enabled ? "border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200" : "border-white/15 bg-white/5 text-slate-400"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-1.5 h-1.5 rounded-full ${active ? "bg-rose-400 animate-pulse" : enabled ? "bg-fuchsia-400" : "bg-slate-500"}` }), active ? "ON" : enabled ? "READY" : "OFF"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-fuchsia-100/85 leading-snug",
							children: "No Mercy. Only Smart Roasts."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap items-center gap-1.5 pt-0.5",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/45 border border-fuchsia-500/25 text-[10px] font-mono text-fuchsia-200",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-2.5 h-2.5 text-rose-400" }),
									"Lv.",
									intensityMeta.level,
									" ",
									intensityMeta.label
								]
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2 pt-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onActivateAndOpen,
								className: `min-h-[44px] flex-1 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${active ? "bg-gradient-to-r from-fuchsia-600 via-purple-600 to-rose-600 text-white shadow-[0_0_18px_rgba(217,70,239,0.45)] hover:brightness-110" : "bg-gradient-to-r from-purple-700/85 via-fuchsia-700/85 to-rose-700/85 text-white border border-fuchsia-400/45 hover:border-fuchsia-300"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-3.5 h-3.5 text-amber-200 shrink-0" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: active ? "Open Savage Studio" : "Activate" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUpRight, { className: "w-3.5 h-3.5 shrink-0 opacity-90" })
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onToggleState,
								"aria-label": active ? "Turn Savage Mode OFF" : "Turn Savage Mode ON",
								className: `min-h-[44px] px-3 py-2 rounded-xl border text-xs font-mono font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] ${active ? "border-rose-400/60 bg-rose-950/60 text-rose-200 hover:bg-rose-900/60" : "border-fuchsia-400/40 bg-[#0B0615] text-fuchsia-200 hover:border-fuchsia-400/75"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: active ? "ON" : "OFF" })]
							})]
						})
					]
				})]
			})
		]
	});
};
// src/pages/Companion/CompanionPage.tsx
var AVATAR_15_STATES = [
	"IDLE",
	"LISTENING",
	"THINKING",
	"SPEAKING",
	"HAPPY",
	"EXCITED",
	"CURIOUS",
	"SAD",
	"COMFORTING",
	"SLEEPING",
	"WAKING",
	"BLINKING",
	"SURPRISED",
	"FOCUSED",
	"PROFESSIONAL"
];
var PERSONALITIES = [
	{
		id: "friendly",
		label: "Friendly",
		tagline: "Warm everyday conversation",
		icon: SmileIcon
	},
	{
		id: "calm",
		label: "Calm",
		tagline: "Unhurried & soothing pace",
		icon: Wind
	},
	{
		id: "cheerful",
		label: "Cheerful",
		tagline: "Bright, uplifting energy",
		icon: Sun
	},
	{
		id: "caring",
		label: "Caring",
		tagline: "Empathetic & attentive",
		icon: Heart
	},
	{
		id: "funny",
		label: "Funny",
		tagline: "Witty & playful banter",
		icon: Laugh
	},
	{
		id: "intelligent",
		label: "Intelligent",
		tagline: "Deep thoughtful explorer",
		icon: Brain
	},
	{
		id: "motivational",
		label: "Motivational",
		tagline: "Focused gentle momentum",
		icon: Flame
	},
	{
		id: "custom",
		label: "Custom",
		tagline: "Your tailored companion tone",
		icon: SlidersVertical
	}
];
function SmileIcon({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className });
}
var MOODS = [
	{
		id: "happy",
		label: "Happy",
		prompt: "I'm feeling happy today! Ask me what's going well and let's chat."
	},
	{
		id: "calm",
		label: "Calm",
		prompt: "I'm feeling calm right now. Let's have an easy, peaceful conversation."
	},
	{
		id: "tired",
		label: "Tired",
		prompt: "I'm feeling pretty tired today. Keep things gentle and comforting."
	},
	{
		id: "stressed",
		label: "Stressed",
		prompt: "I'm feeling a bit stressed. Help me talk it through calmly step by step."
	},
	{
		id: "sad",
		label: "Sad",
		prompt: "I'm feeling down right now. Can we just talk gently for a bit?"
	},
	{
		id: "motivated",
		label: "Motivated",
		prompt: "I'm feeling motivated today! Help me turn this energy into real progress."
	},
	{
		id: "unsure",
		label: "Unsure",
		prompt: "I'm feeling a little unsure what I want to focus on today. Help me think aloud."
	},
	{
		id: "business",
		label: "Business",
		prompt: "Activate Business Brain mode! Think like my CEO strategist & financial advisor—what revenue, marketing, or unit-economics priority should we work on?"
	}
];
var ACTIVITIES = [
	{
		id: "daily_checkin",
		label: "Daily check-in",
		subtitle: "Reflect on your day & energy",
		icon: Coffee,
		prompt: "Let's do a quick daily check-in. Ask me how my day is going so far."
	},
	{
		id: "talk_about_day",
		label: "Talk about your day",
		subtitle: "Unpack highlights or friction",
		icon: MessageCircle,
		prompt: "I want to talk about how my day went. Listen and ask thoughtful questions."
	},
	{
		id: "motivation",
		label: "Motivation",
		subtitle: "Gentle clarity & momentum",
		icon: Flame,
		prompt: "Give me an encouraging, practical boost to start moving on what matters today."
	},
	{
		id: "study_buddy",
		label: "Study buddy",
		subtitle: "Learn or review together",
		icon: BookOpen,
		prompt: "Be my study buddy right now. Ask what topic I want to practice or understand."
	},
	{
		id: "creative_brainstorming",
		label: "Creative brainstorming",
		subtitle: "Explore fresh concepts",
		icon: Sparkles,
		prompt: "Let's brainstorm fresh ideas together. Ask me what domain or project I have in mind."
	},
	{
		id: "storytelling",
		label: "Storytelling",
		subtitle: "Co-create an interactive story",
		icon: Feather,
		prompt: "Let's co-create a short interactive story. Pitch three quick opening settings."
	},
	{
		id: "casual_chat",
		label: "Casual conversations",
		subtitle: "Relaxed open banter",
		icon: Compass,
		prompt: "Let's just have a relaxed, interesting casual chat. Pick a fun topic to start."
	},
	{
		id: "stress_relief",
		label: "Stress-relief conversations",
		subtitle: "Unhurried grounding dialogue",
		icon: Wind,
		prompt: "Help me slow down and unwind with a calm, grounding conversation."
	},
	{
		id: "goals_progress",
		label: "Goals & progress",
		subtitle: "Review milestones & next steps",
		icon: Target,
		prompt: "Let's check in on my personal goals and turn one into a small next step."
	},
	{
		id: "daily_learning",
		label: "Daily learning",
		subtitle: "One curious insight today",
		icon: Brain,
		prompt: "Teach me one fascinating, useful idea in under 3 minutes and ask my thoughts."
	}
];
var DAILY_CONVERSATION_PROMPTS = [
	"What is one small win from today worth noticing?",
	"If you could clear one stressor off your plate right now, what would it be?",
	"What curiosity or side project has been on your mind lately?",
	"Do you want calm listening, brainstorming, or a practical plan right now?"
];
var CompanionPage = () => {
	const { userProfile, firebaseUser, preferences, updatePreferences, jarvisState, currentEmotion, audioLevel, avatarGesture, avatarMode, setAvatarMode, restorePreviousAvatarMode, setCallModeOpen, activeCompanionMood, setActiveCompanionMood, activeCompanionActivity, setActiveCompanionActivity, sendMessage, isStreaming, createNewConversation, setSessionDrawerOpen, setActivePage, toggleContinuousVoice, continuousVoiceActive, isBusinessModeActive, activateBusinessMode, deactivateBusinessMode, businessProfile, isSavageModeActive, activateSavageMode, deactivateSavageMode, proactiveSuggestions, proactiveSuppressedReason, refreshProactive } = useFaiza();
	const [editingMessage, setEditingMessage] = (0, import_react.useState)(null);
	const [draftText, setDraftText] = (0, import_react.useState)("");
	const [customNoteDraft, setCustomNoteDraft] = (0, import_react.useState)(() => preferences.companionCustomPrompt || "");
	const [savingCustom, setSavingCustom] = (0, import_react.useState)(false);
	const [savedBanner, setSavedBanner] = (0, import_react.useState)(false);
	const [controlsFocused, setControlsFocused] = (0, import_react.useState)(false);
	const [overrideAvatarState, setOverrideAvatarState] = (0, import_react.useState)(null);
	const [refreshingProactive, setRefreshingProactive] = (0, import_react.useState)(false);
	const firstName = (0, import_react.useMemo)(() => {
		return (userProfile?.displayName || firebaseUser?.displayName || "Friend").trim().split(/\s+/)[0] || "Friend";
	}, [firebaseUser?.displayName, userProfile?.displayName]);
	const activePersonality = preferences.companionPersonality || "friendly";
	const companionMemoryOn = preferences.companionMemoryEnabled !== false;
	const handleSelectPersonality = async (id) => {
		await updatePreferences({ companionPersonality: id });
	};
	const handleSaveCustomPrompt = async () => {
		setSavingCustom(true);
		try {
			await updatePreferences({
				companionPersonality: "custom",
				companionCustomPrompt: customNoteDraft.trim()
			});
			setSavedBanner(true);
			setTimeout(() => setSavedBanner(false), 2200);
		} finally {
			setSavingCustom(false);
		}
	};
	const handleSelectMood = async (moodId, prompt) => {
		if (moodId === "business") {
			activateBusinessMode({ switchAvatar: true });
			if (!isStreaming) await sendMessage({
				text: prompt,
				companionContext: {
					mode: "business",
					mood: "business",
					businessProfile
				}
			});
			return;
		}
		if (isBusinessModeActive) deactivateBusinessMode();
		if (isSavageModeActive) deactivateSavageMode();
		setActiveCompanionMood(moodId);
		if (!isStreaming) await sendMessage({
			text: prompt,
			companionContext: {
				mode: "companion",
				personality: activePersonality,
				customNote: preferences.companionCustomPrompt || "",
				mood: moodId,
				activity: activeCompanionActivity || void 0
			}
		});
	};
	const handleSelectActivity = async (activityLabel, prompt) => {
		setActiveCompanionActivity(activityLabel);
		if (!isStreaming) await sendMessage({
			text: prompt,
			companionContext: {
				mode: "companion",
				personality: activePersonality,
				customNote: preferences.companionCustomPrompt || "",
				mood: activeCompanionMood || void 0,
				activity: activityLabel
			}
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#070810] text-[#F4F6FF]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			onFocusCapture: () => setControlsFocused(true),
			onBlurCapture: (e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setControlsFocused(false);
			},
			className: `w-full lg:w-[410px] xl:w-[440px] shrink-0 overflow-y-auto overscroll-contain border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0A0D16]/90 p-4 sm:p-5 space-y-5 max-h-[44dvh] lg:max-h-none ${controlsFocused ? "" : "max-lg:[[data-keyboard-open='true']_&]:hidden"}`,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-white/10 bg-[#101421]/85 p-4 flex flex-col items-center text-center gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "w-full flex items-center justify-between gap-2 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-[11px] tracking-[0.18em] text-[#67DFFF]",
								children: "COMPANION MODE"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void updatePreferences({ companionMemoryEnabled: !companionMemoryOn }),
								className: `min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${companionMemoryOn ? "border-[#67DFFF]/45 bg-[#67DFFF]/10 text-[#67DFFF]" : "border-white/10 bg-[#070810] text-[#A2A8BC]"}`,
								children: ["Memory ", companionMemoryOn ? "ON" : "OFF"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HologramStage, {
							mode: avatarMode,
							state: jarvisState,
							emotion: currentEmotion,
							audioLevel,
							gesture: avatarGesture,
							overrideAvatarState,
							batterySaver: preferences.batteryOptimizationMode === "Saver",
							accentColor: preferences.accentColor,
							animationIntensity: preferences.animationIntensity,
							sizePx: 190,
							heightCss: "clamp(210px, 32dvh, 270px)",
							showStateBadge: true,
							showModeSwitcher: true,
							onChangeMode: setAvatarMode,
							onOpenIslamicGuide: () => setActivePage("islamic"),
							onOpenBusinessDashboard: () => setActivePage("business"),
							onOpenSavageStudio: () => setActivePage("savage"),
							onReturnPreviousMode: restorePreviousAvatarMode,
							onClick: () => setCallModeOpen(true),
							subtitle: isBusinessModeActive ? `Business Brain Active — Executive & Financial Mode` : `Here with you, ${firstName} — ${activePersonality} tone`
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "w-full grid grid-cols-2 gap-2 pt-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setCallModeOpen(true),
								className: "min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] text-xs font-semibold hover:opacity-95 transition-opacity",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneCall, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Call" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void toggleContinuousVoice(),
								className: `min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${continuousVoiceActive ? "border-[#67DFFF] bg-[#67DFFF]/15 text-[#67DFFF]" : "border-white/15 bg-[#0A0D16] text-[#F4F6FF] hover:border-[#9870FF]/60"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 text-[#9870FF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: continuousVoiceActive ? "Stop Mic" : "Hands-Free" })]
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-white/10 bg-[#101421]/75 p-3.5 space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-[11px] font-mono tracking-[0.16em] text-[#A2A8BC] uppercase",
							children: "15-State Avatar Expressions"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setOverrideAvatarState(null),
							className: `px-2 py-0.5 rounded-md text-[10px] font-mono border ${overrideAvatarState === null ? "border-[#67DFFF]/60 bg-[#67DFFF]/15 text-[#67DFFF]" : "border-white/15 text-[#A2A8BC] hover:text-white"}`,
							children: "Live Auto"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-1.5",
						children: AVATAR_15_STATES.map((st) => {
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setOverrideAvatarState((prev) => prev === st ? null : st),
								className: `px-2 py-1 rounded-md text-[10px] font-mono border transition-colors ${overrideAvatarState === st ? "border-[#67DFFF] bg-[#67DFFF]/20 text-[#67DFFF]" : "border-white/10 bg-[#070810] text-[#A2A8BC] hover:border-[#9870FF]/50 hover:text-white"}`,
								children: st
							}, st);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-[#9870FF]/30 bg-[#101421]/75 p-3.5 space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-[11px] font-mono tracking-[0.16em] text-[#67DFFF] uppercase",
							children: "Proactive Intelligence"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: refreshingProactive,
							onClick: () => {
								setRefreshingProactive(true);
								refreshProactive().finally(() => setRefreshingProactive(false));
							},
							"aria-label": "Refresh proactive suggestions",
							className: "p-1.5 rounded-lg border border-white/10 bg-[#070810] text-[#A2A8BC] hover:text-[#67DFFF]",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${refreshingProactive ? "animate-spin" : ""}` })
						})]
					}), proactiveSuppressedReason ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-[#8E9BB2]",
						children: proactiveSuppressedReason
					}) : proactiveSuggestions.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-[#8E9BB2]",
						children: "No urgent check-ins right now — FAIZA is quietly watching your schedule."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-2",
						children: proactiveSuggestions.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-2.5 rounded-xl bg-[#070810]/85 border border-white/10 space-y-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-semibold text-[#F4F6FF]",
									children: s.title
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#A2A8BC] leading-relaxed",
									children: s.message
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										if (s.actionType === "open_page" && s.actionTarget) setActivePage(s.actionTarget);
										else if (s.actionType === "daily_briefing") setActivePage("tasks");
										else sendMessage({
											text: s.actionPrompt || s.message,
											companionContext: {
												mode: "companion",
												personality: activePersonality,
												customNote: preferences.companionCustomPrompt || ""
											}
										});
									},
									className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#67DFFF]/15 text-[#67DFFF] border border-[#67DFFF]/35 hover:bg-[#67DFFF]/25",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: s.actionLabel })]
								})
							]
						}, s.id))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-xs font-mono tracking-[0.16em] text-[#A2A8BC] uppercase",
								children: "Personality Style"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setActivePage("personality"),
								className: "text-xs text-[#67DFFF] hover:underline",
								children: "Fine-tune"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 gap-2",
							children: PERSONALITIES.map((p) => {
								const Icon = p.icon;
								const selected = activePersonality === p.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void handleSelectPersonality(p.id),
									className: `min-h-[52px] p-2.5 rounded-xl border text-left transition-colors flex items-start gap-2.5 ${selected ? "border-[#67DFFF]/65 bg-[#101421] text-[#F4F6FF]" : "border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/20"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: `w-4 h-4 mt-0.5 shrink-0 ${selected ? "text-[#67DFFF]" : "text-[#9870FF]"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-semibold truncate",
											children: p.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-[#6F768C] truncate",
											children: p.tagline
										})]
									})]
								}, p.id);
							})
						}),
						activePersonality === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-xl border border-[#9870FF]/35 bg-[#101421] space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-xs font-medium text-[#C4A5FF]",
									children: "Custom Companion Personality Note"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
									rows: 2,
									value: customNoteDraft,
									onChange: (e) => setCustomNoteDraft(e.target.value),
									placeholder: "Example: Speak concisely like a calm creative mentor, mix light Bangla warmth...",
									className: "w-full rounded-lg bg-[#070810] border border-white/10 p-2.5 text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-[#67DFFF]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-[#67DFFF]",
										children: savedBanner ? "Saved to profile" : "Persisted across sessions"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: savingCustom,
										onClick: () => void handleSaveCustomPrompt(),
										className: "min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9870FF]/20 border border-[#9870FF]/50 text-xs font-medium text-[#F4F6FF] hover:border-[#67DFFF]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingCustom ? "Saving..." : "Save Tone" })]
									})]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-xs font-mono tracking-[0.16em] text-[#A2A8BC] uppercase",
							children: "How Are You Feeling? & Mood"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2",
							children: MOODS.map((m) => {
								const isBusiness = m.id === "business";
								const active = isBusiness ? activeCompanionMood === "business" || isBusinessModeActive : activeCompanionMood === m.id && !isSavageModeActive;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: isStreaming,
									onClick: () => void handleSelectMood(m.id, m.prompt),
									className: `min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors text-left flex items-center gap-1.5 ${active ? isBusiness ? "border-amber-400 bg-gradient-to-r from-[#0B1220] to-[#0E1E1A] text-amber-200" : "border-[#9870FF] bg-[#9870FF]/15 text-[#F4F6FF]" : isBusiness ? "border-amber-400/25 bg-[#090F1D] text-amber-100/85 hover:text-amber-200 hover:border-amber-400/60" : "border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/25"}`,
									children: [isBusiness && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Briefcase, { className: "w-3.5 h-3.5 text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: m.label })]
								}, m.id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SavageMoodCard, {
							active: isSavageModeActive,
							enabled: preferences.savageModeEnabled !== false,
							intensity: preferences.savageIntensity ?? 4,
							onActivateAndOpen: () => {
								if (preferences.savageModeEnabled === false) updatePreferences({ savageModeEnabled: true });
								activateSavageMode({
									switchAvatar: true,
									navigate: true
								});
							},
							onToggleState: () => {
								if (isSavageModeActive) deactivateSavageMode();
								else {
									if (preferences.savageModeEnabled === false) updatePreferences({ savageModeEnabled: true });
									activateSavageMode({ switchAvatar: true });
								}
							}
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-xs font-mono tracking-[0.16em] text-[#A2A8BC] uppercase",
						children: "Companion Activities"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2",
						children: ACTIVITIES.map((act) => {
							const Icon = act.icon;
							const active = activeCompanionActivity === act.label;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isStreaming,
								onClick: () => void handleSelectActivity(act.label, act.prompt),
								className: `min-h-[46px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${active ? "border-[#67DFFF]/65 bg-[#101421] text-[#F4F6FF]" : "border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/20"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "w-8 h-8 rounded-lg bg-[#101421] border border-white/10 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4 text-[#67DFFF]" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold truncate",
										children: act.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-[#6F768C] truncate",
										children: act.subtitle
									})]
								})]
							}, act.id);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] leading-relaxed text-[#6F768C] border-t border-white/10 pt-3",
					children: "FAIZA is an AI companion designed for supportive conversation, focus, and daily reflection. It does not replace human relationships or provide clinical medical or mental-health care."
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex-1 flex flex-col min-w-0 min-h-0 bg-[#070810]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0A0D16]/85 flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "font-display text-sm sm:text-base font-semibold text-[#F4F6FF] truncate",
							children: "FAIZA Companion Conversation"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#A2A8BC] truncate",
							children: [
								"Tone: ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[#67DFFF] capitalize",
									children: activePersonality
								}),
								activeCompanionMood ? ` · Mood: ${activeCompanionMood}` : "",
								activeCompanionActivity ? ` · ${activeCompanionActivity}` : ""
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setSessionDrawerOpen(true),
							className: "min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF]",
							children: "Threads"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								createNewConversation().then(() => setActivePage("companion"));
							},
							className: "min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#67DFFF]/40 bg-[#101421] text-xs font-medium text-[#67DFFF] hover:border-[#67DFFF]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquarePlus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "New Chat" })]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#0A0D16]/45 flex items-center gap-2 overflow-x-auto no-scrollbar",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] font-mono text-[#9870FF] shrink-0",
						children: "PROMPTS:"
					}), DAILY_CONVERSATION_PROMPTS.map((prompt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: isStreaming,
						onClick: () => void sendMessage({
							text: prompt,
							companionContext: {
								mode: "companion",
								personality: activePersonality,
								customNote: preferences.companionCustomPrompt || "",
								mood: activeCompanionMood || void 0,
								activity: activeCompanionActivity || void 0
							}
						}),
						className: "min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-[#67DFFF]/50 whitespace-nowrap shrink-0 transition-colors",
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
export { CompanionPage };
