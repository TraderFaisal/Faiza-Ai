import { c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { at as RotateCcw, dn as Check, q as Sparkles } from "./index-DypMjaRc.js";
import { r as useFaiza, t as DEFAULT_PREFERENCES, xt as apiClient } from "./FaizaContext-CnRDdlk4.js";
// src/pages/PersonalityStudio/PersonalityStudio.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var INSTRUCTION_EXAMPLES = [
	"Speak casually in Banglish.",
	"Be more encouraging.",
	"Keep replies short unless I ask for details.",
	"Use a sweet and friendly tone.",
	"Do not use too many emojis.",
	"Help me stay focused on my goals."
];
var PERSONALITY_PRESETS = [
	{
		id: "jarvis-pro",
		label: "JARVIS Professional",
		tagline: "Crisp, poised, strategic & direct",
		patch: {
			warmth: "Balanced",
			friendliness: "Balanced",
			empathy: "Balanced",
			affectionLevel: "Low",
			humor: "Low",
			playfulness: "Low",
			formality: "Balanced",
			proactivity: "High",
			followUpFrequency: "Balanced",
			responseLength: "Balanced",
			emotionalSupport: "Balanced",
			customInstructions: "Communicate like an intelligent, composed JARVIS-grade executive assistant: clear, structured, reliable, and crisp."
		}
	},
	{
		id: "friendly-companion",
		label: "Friendly Assistant",
		tagline: "Warm, caring, playful & natural",
		patch: {
			warmth: "High",
			friendliness: "High",
			empathy: "High",
			affectionLevel: "Balanced",
			humor: "Balanced",
			playfulness: "Balanced",
			formality: "Casual",
			proactivity: "Balanced",
			followUpFrequency: "Balanced",
			responseLength: "Balanced",
			emotionalSupport: "High",
			customInstructions: "Be sweet, warm, supportive, and easygoing in English, Bangla, or Banglish—like a caring close friend."
		}
	},
	{
		id: "study-assistant",
		label: "Study Assistant",
		tagline: "Patient explanations & active recall",
		patch: {
			warmth: "High",
			friendliness: "High",
			empathy: "High",
			affectionLevel: "Low",
			humor: "Low",
			playfulness: "Low",
			formality: "Balanced",
			proactivity: "High",
			followUpFrequency: "High",
			responseLength: "Detailed",
			emotionalSupport: "High",
			customInstructions: "Break concepts down step-by-step with intuitive examples, check understanding gently, and track my learning progress."
		}
	},
	{
		id: "developer-assistant",
		label: "Developer Assistant",
		tagline: "Fast, technical, clean code focus",
		patch: {
			warmth: "Balanced",
			friendliness: "Balanced",
			empathy: "Balanced",
			affectionLevel: "Low",
			humor: "Low",
			playfulness: "Low",
			formality: "Casual",
			proactivity: "Balanced",
			followUpFrequency: "Low",
			responseLength: "Balanced",
			emotionalSupport: "Low",
			customInstructions: "Prioritize production-quality code, root-cause debugging, and concise technical trade-offs without fluff."
		}
	},
	{
		id: "research-assistant",
		label: "Research Assistant",
		tagline: "Source-grounded deep analysis",
		patch: {
			warmth: "Balanced",
			friendliness: "Balanced",
			empathy: "Balanced",
			affectionLevel: "Low",
			humor: "Low",
			playfulness: "Low",
			formality: "Formal",
			proactivity: "High",
			followUpFrequency: "Balanced",
			responseLength: "Detailed",
			emotionalSupport: "Balanced",
			customInstructions: "Verify facts with web grounding when needed, compare pros and cons objectively, and cite clear sources."
		}
	},
	{
		id: "islamic-guide",
		label: "FAIZA Islamic Guide",
		tagline: "Humble, source-grounded Islamic learning",
		patch: {
			warmth: "High",
			friendliness: "High",
			empathy: "High",
			affectionLevel: "Low",
			humor: "Low",
			playfulness: "Low",
			formality: "Balanced",
			proactivity: "Balanced",
			followUpFrequency: "Balanced",
			responseLength: "Balanced",
			emotionalSupport: "High",
			customInstructions: "[FAIZA ISLAMIC INTELLIGENCE MODE] Act as FAIZA Islamic Guide — wise, respectful, gentle, humble, honest, and grounded strictly in Quran, Sahih Hadith, and recognized Tafsir with Islamic Adab."
		}
	},
	{
		id: "business-brain",
		label: "FAIZA Business Brain",
		tagline: "CEO strategy, unit economics & growth clarity",
		patch: {
			warmth: "Balanced",
			friendliness: "Balanced",
			empathy: "Balanced",
			affectionLevel: "Low",
			humor: "Low",
			playfulness: "Low",
			formality: "Formal",
			proactivity: "High",
			followUpFrequency: "Balanced",
			responseLength: "Balanced",
			emotionalSupport: "Low",
			customInstructions: "[FAIZA BUSINESS BRAIN] Think like a seasoned CEO, startup founder, and financial strategist. Prioritize ROI, unit economics, clear market truth without guessing, and concrete 7-day execution steps."
		}
	}
];
var PersonalityStudio = () => {
	const { preferences, updatePreferences } = useFaiza();
	const [draft, setDraft] = (0, import_react.useState)(preferences);
	const [saving, setSaving] = (0, import_react.useState)(false);
	const [savedToast, setSavedToast] = (0, import_react.useState)(false);
	const [samplePrompt, setSamplePrompt] = (0, import_react.useState)("Hey Faiza, I had a long day working on my goals. Any quick thoughts?");
	const [previewResponse, setPreviewResponse] = (0, import_react.useState)("");
	const [previewLoading, setPreviewLoading] = (0, import_react.useState)(false);
	const [previewError, setPreviewError] = (0, import_react.useState)(null);
	(0, import_react.useEffect)(() => {
		setDraft(preferences);
	}, [preferences]);
	const handleSave = async () => {
		setSaving(true);
		try {
			await updatePreferences({
				warmth: draft.warmth,
				friendliness: draft.friendliness,
				empathy: draft.empathy,
				affectionLevel: draft.affectionLevel,
				humor: draft.humor,
				playfulness: draft.playfulness,
				responseLength: draft.responseLength,
				emotionalSupport: draft.emotionalSupport,
				formality: draft.formality,
				proactivity: draft.proactivity,
				proactiveConversation: draft.proactiveConversation,
				followUpFrequency: draft.followUpFrequency,
				silenceBehavior: draft.silenceBehavior,
				silenceTimeoutSec: draft.silenceTimeoutSec,
				quietMode: draft.quietMode,
				autoListening: draft.autoListening,
				voiceSpeed: draft.voiceSpeed,
				language: draft.language,
				customInstructions: draft.customInstructions
			});
			setSavedToast(true);
			setTimeout(() => setSavedToast(false), 2200);
		} finally {
			setSaving(false);
		}
	};
	const handleApplyPreset = async (preset) => {
		setDraft((prev) => ({
			...prev,
			...preset.patch
		}));
		await updatePreferences(preset.patch);
		setSavedToast(true);
		setTimeout(() => setSavedToast(false), 2200);
	};
	const handleReset = async () => {
		const resetValues = {
			warmth: DEFAULT_PREFERENCES.warmth,
			friendliness: DEFAULT_PREFERENCES.friendliness,
			empathy: DEFAULT_PREFERENCES.empathy,
			affectionLevel: DEFAULT_PREFERENCES.affectionLevel,
			humor: DEFAULT_PREFERENCES.humor,
			playfulness: DEFAULT_PREFERENCES.playfulness,
			responseLength: DEFAULT_PREFERENCES.responseLength,
			emotionalSupport: DEFAULT_PREFERENCES.emotionalSupport,
			formality: DEFAULT_PREFERENCES.formality,
			proactivity: DEFAULT_PREFERENCES.proactivity,
			proactiveConversation: DEFAULT_PREFERENCES.proactiveConversation,
			followUpFrequency: DEFAULT_PREFERENCES.followUpFrequency,
			silenceBehavior: DEFAULT_PREFERENCES.silenceBehavior,
			silenceTimeoutSec: DEFAULT_PREFERENCES.silenceTimeoutSec,
			quietMode: DEFAULT_PREFERENCES.quietMode,
			autoListening: DEFAULT_PREFERENCES.autoListening,
			voiceSpeed: DEFAULT_PREFERENCES.voiceSpeed,
			language: DEFAULT_PREFERENCES.language,
			customInstructions: ""
		};
		setDraft((prev) => ({
			...prev,
			...resetValues
		}));
		await updatePreferences(resetValues);
	};
	const handlePreview = async () => {
		setPreviewLoading(true);
		setPreviewError(null);
		try {
			const { preview } = await apiClient.previewPersonality(draft, samplePrompt);
			setPreviewResponse(preview);
		} catch (err) {
			setPreviewError(err instanceof Error ? err.message : "Unable to generate style preview.");
		} finally {
			setPreviewLoading(false);
		}
	};
	const renderSegmented = (label, value, options, onChange) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-center justify-between text-xs",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "font-medium text-slate-700 dark:text-[#EAF0FA]",
				children: label
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "font-mono text-[#77DDF7]",
				children: value
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10",
			children: options.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => onChange(opt),
				className: `py-1.5 text-xs font-medium rounded-md transition-colors ${value === opt ? "bg-[#B78CFF] text-[#070911]" : "text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]"}`,
				children: opt
			}, opt))
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 min-h-0 faiza-mobile-scroll bg-white dark:bg-[#070911] p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-5xl mx-auto space-y-6",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]",
						children: "Personality Studio"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]",
						children: "Shape FAIZA’s warmth, empathy, proactivity, voice cadence, and silence instincts."
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void handleReset(),
							className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Reset Default" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void handleSave(),
							disabled: saving,
							className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911] hover:bg-[#c8a8ff] disabled:opacity-50",
							children: [savedToast ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savedToast ? "Saved" : saving ? "Saving..." : "Save Personality" })]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-semibold tracking-wider text-slate-500 dark:text-[#8E9BB2]",
						children: "ONE-CLICK PERSONALITY PRESETS"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5",
						children: PERSONALITY_PRESETS.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void handleApplyPreset(preset),
							className: "p-3 rounded-xl text-left bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/60 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]",
								children: preset.label
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9BB2]",
								children: preset.tagline
							})]
						}, preset.id))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-7 p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-5",
								children: [
									renderSegmented("Warmth", draft.warmth, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										warmth: v
									}))),
									renderSegmented("Friendliness", draft.friendliness || "High", [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										friendliness: v
									}))),
									renderSegmented("Empathy", draft.empathy, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										empathy: v
									}))),
									renderSegmented("Affectionate Style", draft.affectionLevel, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										affectionLevel: v
									}))),
									renderSegmented("Humor", draft.humor, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										humor: v
									}))),
									renderSegmented("Playfulness", draft.playfulness, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										playfulness: v
									}))),
									renderSegmented("Formality", draft.formality, [
										"Casual",
										"Balanced",
										"Formal"
									], (v) => setDraft((p) => ({
										...p,
										formality: v
									}))),
									renderSegmented("Proactivity", draft.proactivity, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										proactivity: v
									}))),
									renderSegmented("Follow-up Frequency", draft.followUpFrequency, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										followUpFrequency: v
									}))),
									renderSegmented("Conversation Length", draft.responseLength, [
										"Short",
										"Balanced",
										"Detailed"
									], (v) => setDraft((p) => ({
										...p,
										responseLength: v
									}))),
									renderSegmented("Emotional Support", draft.emotionalSupport, [
										"Low",
										"Balanced",
										"High"
									], (v) => setDraft((p) => ({
										...p,
										emotionalSupport: v
									}))),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-medium text-slate-700 dark:text-[#EAF0FA]",
												children: "Language"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[#77DDF7]",
												children: draft.language
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10",
											children: [
												"Auto",
												"Bangla",
												"Banglish",
												"English"
											].map((lang) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setDraft((p) => ({
													...p,
													language: lang
												})),
												className: `py-1.5 text-[11px] font-medium rounded-md transition-colors ${draft.language === lang ? "bg-[#77DDF7] text-[#070911]" : "text-slate-500 dark:text-[#8E9BB2]"}`,
												children: lang
											}, lang))
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-medium text-slate-700 dark:text-[#EAF0FA]",
												children: "Voice Speed"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[#77DDF7]",
												children: [draft.voiceSpeed, "x"]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "range",
											min: .7,
											max: 1.3,
											step: .02,
											value: Number(draft.voiceSpeed) || .92,
											onChange: (e) => setDraft((p) => ({
												...p,
												voiceSpeed: Number(e.target.value).toFixed(2)
											})),
											className: "w-full accent-[#B78CFF]"
										})]
									}),
									renderSegmented("Silence Behavior", draft.silenceBehavior, [
										"Silent",
										"GentlePrompt",
										"Adaptive"
									], (v) => setDraft((p) => ({
										...p,
										silenceBehavior: v
									}))),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-medium text-slate-700 dark:text-[#EAF0FA]",
												children: "Silence Pause Timeout"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[#77DDF7]",
												children: [draft.silenceTimeoutSec, "s"]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "range",
											min: 6,
											max: 45,
											step: 1,
											value: draft.silenceTimeoutSec,
											onChange: (e) => setDraft((p) => ({
												...p,
												silenceTimeoutSec: Number(e.target.value)
											})),
											className: "w-full accent-[#77DDF7]"
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold text-slate-800 dark:text-[#EAF0FA]",
										children: "Proactive Conversation"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Keep conversation flowing naturally with relevant follow-ups."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setDraft((p) => ({
											...p,
											proactiveConversation: !p.proactiveConversation
										})),
										className: `px-3.5 py-1.5 rounded-lg text-xs font-medium border shrink-0 ${draft.proactiveConversation ? "bg-[#B78CFF]/20 text-[#B78CFF] border-[#B78CFF]/40" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500"}`,
										children: draft.proactiveConversation ? "On" : "Off"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold text-slate-800 dark:text-[#EAF0FA]",
										children: "Quiet Mode"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Suppress unsolicited speech and voice readout."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setDraft((p) => ({
											...p,
											quietMode: !p.quietMode
										})),
										className: `px-3.5 py-1.5 rounded-lg text-xs font-medium border shrink-0 ${draft.quietMode ? "bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/40" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500"}`,
										children: draft.quietMode ? "Quiet Active" : "Standard"
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "Custom Instructions"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										rows: 4,
										value: draft.customInstructions,
										onChange: (e) => setDraft((p) => ({
											...p,
											customInstructions: e.target.value
										})),
										placeholder: "Add personal guidance for FAIZA (e.g., Speak casually in Banglish, keep replies short unless I ask for details...)",
										className: "w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#B78CFF]"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap gap-1.5 pt-1",
										children: INSTRUCTION_EXAMPLES.map((ex) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setDraft((p) => ({
												...p,
												customInstructions: p.customInstructions ? `${p.customInstructions.trim()}\n${ex}` : ex
											})),
											className: "text-[11px] px-2.5 py-1 rounded-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:border-[#B78CFF]/50",
											children: ["+ ", ex]
										}, ex))
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]",
								children: "Response Style Preview"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5",
								children: "Test how your active tuning shapes FAIZA’s voice before saving."
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Sample Prompt"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										rows: 2,
										value: samplePrompt,
										onChange: (e) => setSamplePrompt(e.target.value),
										className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#77DDF7]"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void handlePreview(),
										disabled: previewLoading,
										className: "w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40 hover:border-[#77DDF7]/60 disabled:opacity-50",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 text-[#F0A8D5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: previewLoading ? "Generating Preview..." : "Preview FAIZA Response" })]
									})
								]
							}),
							previewError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3",
								children: previewError
							}),
							previewResponse && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-xl bg-white dark:bg-[#070911] border border-[#B78CFF]/25 space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] font-mono text-[#F0A8D5]",
									children: "FAIZA PREVIEW"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm text-slate-800 dark:text-[#EAF0FA] leading-relaxed whitespace-pre-wrap",
									children: previewResponse
								})]
							})
						]
					})]
				})
			]
		})
	});
};
export { PersonalityStudio };
