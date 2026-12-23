import { c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { Ct as MicOff, F as Volume2, Gt as Flame, P as VolumeX, S as SAVAGE_VOICE_PERSONALITIES, St as Mic, Tt as MessageSquarePlus, at as RotateCcw, b as SAVAGE_QUICK_ACTIONS, dn as Check, ft as PhoneCall, g as ChatComposer, p as ChatStream, q as Sparkles, rt as Send, s as FaizaSavageHologram, t as useMobileKeyboardViewport, tn as Copy, wt as MessageSquare, x as SAVAGE_ROAST_STYLES, y as SAVAGE_EXPRESSIONS } from "./index-DypMjaRc.js";
import { t as Power } from "./power-aH1TbGhp.js";
import { t as Zap } from "./zap-B99uoXu2.js";
import { B as SAVAGE_INTENSITY_LEVELS, G as mapFaizaEmotionToVoiceStyle, J as resolveSavageExpression, K as normalizeSavageStyle, U as getIntensityTierFromLevel, V as SAVAGE_INTENSITY_TIERS, W as getSavageIntensityMeta, q as resolveFaizaEmotion, r as useFaiza, vt as faizaVoicePlayer, xt as apiClient } from "./FaizaContext-CnRDdlk4.js";
// src/pages/Savage/SavagePage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var COMEBACK_VIBES = [
	"Smart & Sharp",
	"Playful Tease",
	"Calm Shutdown",
	"Bengali Adda"
];
var SavagePage = () => {
	const { preferences, updatePreferences, jarvisState, currentEmotion, audioLevel, messages, streamingText, isStreaming, isSpeaking, speakText, stopSpeaking, sendMessage, createNewConversation, setSessionDrawerOpen, setCallModeOpen, continuousVoiceActive, toggleContinuousVoice, liveUserTranscript, isSavageModeActive, activateSavageMode, deactivateSavageMode, savageExpressionOverride, setSavageExpressionOverride, restorePreviousAvatarMode, hapticTap, featureFlags, savageAdminConfig, clearSavageComedyMemory } = useFaiza();
	const { keyboardOpen } = useMobileKeyboardViewport();
	const [mobilePanel, setMobilePanel] = (0, import_react.useState)("stage");
	const [editingMessage, setEditingMessage] = (0, import_react.useState)(null);
	const [draftText, setDraftText] = (0, import_react.useState)("");
	const [clearingMemory, setClearingMemory] = (0, import_react.useState)(false);
	const [memoryNotice, setMemoryNotice] = (0, import_react.useState)(null);
	const [comebackInput, setComebackInput] = (0, import_react.useState)("");
	const [comebackVibe, setComebackVibe] = (0, import_react.useState)("Smart & Sharp");
	const [comebackLoading, setComebackLoading] = (0, import_react.useState)(false);
	const [comebackError, setComebackError] = (0, import_react.useState)(null);
	const [comebackNotice, setComebackNotice] = (0, import_react.useState)(null);
	const [comebacks, setComebacks] = (0, import_react.useState)([]);
	const [copiedComebackId, setCopiedComebackId] = (0, import_react.useState)(null);
	const savageGloballyEnabled = featureFlags.savageEngine && savageAdminConfig.enabled;
	const savageEnabledInSettings = savageGloballyEnabled && preferences.savageModeEnabled !== false;
	const activeIntensity = preferences.savageIntensity ?? savageAdminConfig.defaultIntensity ?? 4;
	const activeStyle = normalizeSavageStyle(preferences.savageStyle ?? "Auto");
	const activeVoicePersonality = preferences.savageVoicePersonality ?? savageAdminConfig.defaultVoicePersonality ?? "Savage Queen";
	const animationEnabled = preferences.savageAnimationEnabled !== false;
	const autoExpressionEnabled = preferences.savageAutoExpression !== false;
	const comedyMemoryEnabled = savageAdminConfig.comedyMemoryEnabled && preferences.savageComedyMemory !== false;
	const profanityEnabled = preferences.savageProfanityEnabled === true;
	const activeTier = getIntensityTierFromLevel(activeIntensity);
	const visibleStyles = (0, import_react.useMemo)(() => {
		const allowed = new Set(savageAdminConfig.availableStyles || []);
		return SAVAGE_ROAST_STYLES.filter((st) => st.id === "Auto" || allowed.size === 0 || allowed.has(st.id));
	}, [savageAdminConfig.availableStyles]);
	const intensityMeta = getSavageIntensityMeta(activeIntensity);
	const latestAssistantReply = (0, import_react.useMemo)(() => {
		if (streamingText) return streamingText;
		for (let i = messages.length - 1; i >= 0; i -= 1) if (messages[i]?.role === "assistant") return messages[i].content;
		return "";
	}, [messages, streamingText]);
	const currentFaizaEmotion = (0, import_react.useMemo)(() => resolveFaizaEmotion({
		latestText: latestAssistantReply,
		jarvisState,
		emotionSignal: currentEmotion,
		autoDetect: autoExpressionEnabled
	}), [
		autoExpressionEnabled,
		currentEmotion,
		jarvisState,
		latestAssistantReply
	]);
	const currentVoiceStyle = (0, import_react.useMemo)(() => mapFaizaEmotionToVoiceStyle(currentFaizaEmotion), [currentFaizaEmotion]);
	const currentExpression = (0, import_react.useMemo)(() => {
		if (savageExpressionOverride) return savageExpressionOverride;
		if (!autoExpressionEnabled) return "Idle";
		return resolveSavageExpression({
			jarvisState,
			emotion: currentEmotion,
			latestText: latestAssistantReply
		});
	}, [
		autoExpressionEnabled,
		currentEmotion,
		jarvisState,
		latestAssistantReply,
		savageExpressionOverride
	]);
	const handleQuickAction = async (actionId, prompt, expr) => {
		if (isStreaming) return;
		hapticTap(10);
		if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
		if (!isSavageModeActive) activateSavageMode({ switchAvatar: true });
		setSavageExpressionOverride(expr);
		setMobilePanel("chat");
		await sendMessage({
			text: prompt,
			companionContext: {
				mode: "savage",
				mood: "savage",
				savageIntensity: activeIntensity,
				savageStyle: activeStyle,
				savageAction: actionId,
				savageVoicePersonality: activeVoicePersonality,
				savageComedyMemory: comedyMemoryEnabled,
				savageProfanityEnabled: profanityEnabled
			}
		});
		if (autoExpressionEnabled) setSavageExpressionOverride(null);
	};
	const handleClearComedyMemory = async () => {
		setClearingMemory(true);
		setMemoryNotice(null);
		try {
			const res = await clearSavageComedyMemory();
			setMemoryNotice(res.count > 0 ? `Cleared ${res.count} comedy callback memory entries.` : "Comedy memory is already clean.");
		} catch (err) {
			setMemoryNotice(err instanceof Error ? err.message : "Unable to clear comedy memory.");
		} finally {
			setClearingMemory(false);
		}
	};
	const handleGenerateComebacks = async () => {
		const clean = comebackInput.trim();
		if (!clean || comebackLoading) return;
		hapticTap(10);
		setComebackLoading(true);
		setComebackError(null);
		setComebackNotice(null);
		try {
			const res = await apiClient.generateSavageComebacks({
				incomingText: clean,
				vibe: comebackVibe,
				intensity: activeIntensity,
				style: activeStyle
			});
			setComebacks(res.comebacks || []);
			if (res.safetyNotice) setComebackNotice(res.safetyNotice);
			else if (res.comebacks?.[0]?.expression && autoExpressionEnabled) setSavageExpressionOverride(res.comebacks[0].expression);
		} catch (err) {
			setComebackError(err instanceof Error ? err.message : "Unable to generate comebacks.");
		} finally {
			setComebackLoading(false);
		}
	};
	const handleCopyComeback = async (option) => {
		try {
			await navigator.clipboard.writeText(option.reply);
			setCopiedComebackId(option.id);
			setTimeout(() => {
				setCopiedComebackId((prev) => prev === option.id ? null : prev);
			}, 1500);
		} catch {}
	};
	if (!savageEnabledInSettings) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 flex items-center justify-center p-6 bg-gradient-to-b from-[#05030A] via-[#0E0519] to-[#05030A]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md w-full rounded-2xl border border-fuchsia-500/35 bg-[#0B0614]/90 p-6 space-y-4 text-center shadow-[0_0_32px_rgba(217,70,239,0.18)]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mx-auto w-12 h-12 rounded-2xl bg-fuchsia-500/15 border border-fuchsia-400/40 flex items-center justify-center text-2xl",
					children: "🔥"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-lg font-bold text-white",
					children: savageGloballyEnabled ? "Savage Mode Is Paused" : "Savage Engine Paused by Admin"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-fuchsia-100/75 leading-relaxed",
					children: savageGloballyEnabled ? "Savage Mode is currently turned off in your Savage Settings. Enable it anytime to bring back FAIZA's smart roasts and live expressions." : "An administrator has temporarily paused Savage Engine platform-wide."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-center gap-2 pt-1",
					children: [savageGloballyEnabled && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							updatePreferences({ savageModeEnabled: true });
							activateSavageMode({ switchAvatar: true });
						},
						className: "min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white text-xs font-semibold",
						children: "Enable Savage Mode"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: restorePreviousAvatarMode,
						className: "min-h-[44px] px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs text-slate-200",
						children: "Return to Previous Mode"
					})]
				})
			]
		})
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 overflow-hidden bg-[#05030B] text-[#F4F0FF]",
		children: [
			!keyboardOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "lg:hidden shrink-0 px-3 py-2 border-b border-fuchsia-500/25 bg-[#090412]/95 flex items-center justify-between gap-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 gap-1.5 flex-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setMobilePanel("stage"),
						className: `min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${mobilePanel === "stage" ? "border-fuchsia-400/75 bg-gradient-to-r from-purple-900/70 to-rose-900/60 text-white" : "border-white/10 bg-[#0D0717] text-fuchsia-200/70"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-3.5 h-3.5 text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Savage Stage" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setMobilePanel("chat"),
						className: `min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${mobilePanel === "chat" ? "border-fuchsia-400/75 bg-gradient-to-r from-purple-900/70 to-rose-900/60 text-white" : "border-white/10 bg-[#0D0717] text-fuchsia-200/70"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquare, { className: "w-3.5 h-3.5 text-fuchsia-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
							"Roast Chat (",
							messages.length,
							")"
						] })]
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
				className: `${mobilePanel === "stage" && !keyboardOpen ? "flex flex-1 lg:flex-none" : "hidden lg:flex"} w-full lg:w-[440px] xl:w-[470px] shrink-0 flex-col min-h-0 faiza-mobile-scroll pb-[max(5rem,env(safe-area-inset-bottom))] lg:pb-5 border-b lg:border-b-0 lg:border-r border-fuchsia-500/25 bg-gradient-to-b from-[#080412] via-[#0F061C] to-[#08030F] p-3.5 sm:p-5 space-y-4`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-fuchsia-500/30 bg-[#0C0617]/90 p-3.5 space-y-2.5 shadow-[0_0_24px_rgba(168,85,247,0.14)]",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "inline-flex items-center gap-2 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2.5 h-2.5 rounded-full shrink-0 ${isSavageModeActive ? "bg-rose-400 animate-pulse" : "bg-fuchsia-400"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[11px] font-bold tracking-[0.16em] text-rose-300 uppercase truncate",
										children: isSavageModeActive ? "SAVAGE MODE ON 😈" : "SAVAGE MODE STANDBY"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											if (isSavageModeActive) deactivateSavageMode();
											else activateSavageMode({ switchAvatar: true });
										},
										className: `min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold inline-flex items-center gap-1 transition-colors ${isSavageModeActive ? "border-rose-400/60 bg-rose-950/60 text-rose-200" : "border-fuchsia-400/50 bg-fuchsia-950/40 text-fuchsia-200"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSavageModeActive ? "ON" : "OFF" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: restorePreviousAvatarMode,
										title: "Exit Savage Mode & return to previous mode",
										className: "min-h-[34px] px-2.5 py-1 rounded-lg border border-white/15 bg-black/40 text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "hidden sm:inline",
											children: "Exit"
										})]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-fuchsia-100/90 font-medium",
									children: [
										"Personality:",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-white uppercase",
											children: activeVoicePersonality
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-[11px] text-rose-300",
									children: [
										"Lv.",
										intensityMeta.level,
										"/5 · ",
										intensityMeta.label
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2 pt-0.5 text-[11px]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: `inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono uppercase ${currentFaizaEmotion === "rage" ? "bg-red-500/20 border-red-400/50 text-red-200" : currentFaizaEmotion === "sad" ? "bg-sky-500/20 border-sky-400/50 text-sky-200" : currentFaizaEmotion === "happy" ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200" : currentFaizaEmotion === "affectionate" ? "bg-pink-500/20 border-pink-400/50 text-pink-200" : "bg-fuchsia-500/15 border-fuchsia-400/35 text-fuchsia-200"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3 h-3" }),
											"Mood: ",
											currentFaizaEmotion
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-400/30 font-mono text-purple-200",
										children: ["Voice: ", currentVoiceStyle]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 font-mono text-slate-200",
										children: [
											activeTier,
											" · ",
											activeStyle
										]
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "relative rounded-2xl border border-fuchsia-500/35 bg-gradient-to-b from-[#07030D] via-[#130622] to-[#08030F] px-3 pt-4 pb-3 flex flex-col items-center justify-center overflow-hidden shadow-[inset_0_0_40px_rgba(192,38,211,0.16)]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full flex items-center justify-center",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FaizaSavageHologram, {
								state: jarvisState,
								emotion: currentEmotion,
								faizaEmotion: currentFaizaEmotion,
								audioLevel,
								latestReplyText: latestAssistantReply,
								expressionOverride: savageExpressionOverride,
								autoExpression: autoExpressionEnabled,
								animationEnabled,
								animationIntensity: preferences.animationIntensity || "Balanced",
								heightCss: "clamp(250px, 34dvh, 360px)",
								onClick: () => {
									hapticTap(10);
									if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
									if (isSpeaking) stopSpeaking();
									else if (featureFlags.voiceAssistant) toggleContinuousVoice();
								}
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "w-full mt-3 pt-2.5 border-t border-fuchsia-500/20 space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-[11px] font-mono text-fuchsia-200/80",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "CHARACTER EXPRESSIONS" }), savageExpressionOverride && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setSavageExpressionOverride(null),
									className: "text-rose-300 hover:underline",
									children: "Reset to Auto"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1",
								children: SAVAGE_EXPRESSIONS.map((exp) => {
									const selected = currentExpression === exp.id;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setSavageExpressionOverride((prev) => prev === exp.id ? null : exp.id),
										className: `min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${selected ? "border-fuchsia-400 bg-fuchsia-500/25 text-white" : "border-white/10 bg-black/40 text-fuchsia-200/75 hover:text-white hover:border-fuchsia-400/45"}`,
										children: exp.label
									}, exp.id);
								})
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase",
								children: "Quick Savage Actions"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-mono text-rose-300/85",
								children: "INSTANT AI"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2",
							children: SAVAGE_QUICK_ACTIONS.map((action) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isStreaming,
								onClick: () => void handleQuickAction(action.id, action.prompt, action.expression),
								className: "min-h-[48px] px-3.5 py-2.5 rounded-xl border border-fuchsia-500/30 bg-[#0D0618]/90 hover:border-rose-400/70 hover:bg-[#190929] active:scale-[0.985] disabled:opacity-50 text-left flex items-center gap-3 transition-all",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-lg leading-none shrink-0",
										"aria-hidden": "true",
										children: action.emoji
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0 flex-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-display text-xs font-bold tracking-wide text-white truncate",
											children: action.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-fuchsia-200/70 truncate",
											children: action.subtitle
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-3.5 h-3.5 text-rose-400 shrink-0 opacity-80" })
								]
							}, action.id))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-rose-500/30 bg-[#0D0618]/90 p-3.5 space-y-2.5 shadow-[0_0_20px_rgba(244,63,94,0.12)]",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "text-[11px] font-mono tracking-[0.16em] text-rose-300 uppercase",
										children: "Savage Comeback Lab"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] font-mono text-fuchsia-300/80",
									children: "3 ANGLES"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								value: comebackInput,
								onChange: (e) => setComebackInput(e.target.value),
								rows: 2,
								maxLength: 600,
								placeholder: "Paste a friend's excuse, boast, or tease...",
								className: "w-full rounded-xl border border-fuchsia-500/25 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-fuchsia-200/45 focus:outline-none focus:border-rose-400 resize-none"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 gap-1.5",
								children: COMEBACK_VIBES.map((vibeOpt) => {
									return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setComebackVibe(vibeOpt),
										className: `min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors truncate ${comebackVibe === vibeOpt ? "border-rose-400 bg-rose-600/25 text-white" : "border-white/10 bg-black/40 text-fuchsia-200/75 hover:text-white"}`,
										children: vibeOpt
									}, vibeOpt);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: comebackLoading || !comebackInput.trim(),
								onClick: () => void handleGenerateComebacks(),
								className: "w-full min-h-[42px] px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-rose-600 hover:from-fuchsia-500 hover:to-rose-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: comebackLoading ? "Cooking 3 Comebacks..." : "Generate 3 Comebacks" })]
							}),
							comebackError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded-lg px-2.5 py-1.5",
								children: comebackError
							}),
							comebackNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-amber-200 bg-amber-950/40 border border-amber-400/35 rounded-lg px-2.5 py-1.5",
								children: comebackNotice
							}),
							comebacks.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-2 pt-1",
								children: comebacks.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-xl border border-fuchsia-400/25 bg-black/55 p-2.5 space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 text-[10px] font-mono",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-rose-300 font-semibold uppercase truncate",
												children: opt.angle
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-fuchsia-300/75 truncate",
												children: opt.styleUsed
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-fuchsia-50 leading-relaxed",
											children: opt.reply
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void handleCopyComeback(opt),
													className: "min-h-[30px] px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:border-fuchsia-400/60 text-[11px] text-fuchsia-100 inline-flex items-center gap-1",
													children: copiedComebackId === opt.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copied" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copy" })] })
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => {
														if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
														setSavageExpressionOverride(opt.expression);
														speakText(opt.reply, currentEmotion, true);
													},
													className: "min-h-[30px] px-2.5 py-1 rounded-lg border border-fuchsia-400/35 bg-fuchsia-950/40 hover:border-fuchsia-300 text-[11px] text-fuchsia-100 inline-flex items-center gap-1",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3 h-3 text-rose-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speak" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: isStreaming,
													onClick: () => {
														setMobilePanel("chat");
														sendMessage({
															text: `Improve or follow up on this comeback against "${comebackInput.trim()}": "${opt.reply}"`,
															companionContext: {
																mode: "savage",
																mood: "savage",
																savageIntensity: activeIntensity,
																savageStyle: opt.styleUsed,
																savageAction: "savage_reply",
																savageVoicePersonality: activeVoicePersonality,
																savageComedyMemory: comedyMemoryEnabled,
																savageProfanityEnabled: profanityEnabled
															}
														});
													},
													className: "min-h-[30px] px-2.5 py-1 rounded-lg border border-rose-400/35 bg-rose-950/35 hover:border-rose-300 text-[11px] text-rose-100 inline-flex items-center gap-1 disabled:opacity-45",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Use in Chat" })]
												})
											]
										})
									]
								}, opt.id))
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-fuchsia-500/25 bg-[#0C0617]/85 p-3.5 space-y-2.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase",
									children: "Roast Intensity"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-xs font-semibold text-rose-300",
									children: [
										activeTier,
										" · Lv.",
										activeIntensity
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-3 gap-1.5",
								children: SAVAGE_INTENSITY_TIERS.map((tierOpt) => {
									const selected = activeTier === tierOpt.tier;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void updatePreferences({ savageIntensity: tierOpt.level }),
										className: `min-h-[38px] px-2 py-1 rounded-xl border text-center transition-all ${selected ? "border-fuchsia-400 bg-gradient-to-r from-fuchsia-600/40 to-rose-600/40 text-white" : "border-white/10 bg-black/40 text-fuchsia-200/75 hover:border-fuchsia-400/50 hover:text-white"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[11px] font-semibold",
											children: tierOpt.tier
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block font-mono text-[9px] opacity-75",
											children: tierOpt.range
										})]
									}, tierOpt.tier);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-5 gap-1.5",
								children: SAVAGE_INTENSITY_LEVELS.map((lvl) => {
									const selected = activeIntensity === lvl.level;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void updatePreferences({ savageIntensity: lvl.level }),
										className: `min-h-[46px] px-1.5 py-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-0.5 transition-all ${selected ? "border-rose-400 bg-gradient-to-b from-fuchsia-600/35 to-rose-600/35 text-white shadow-[0_0_14px_rgba(244,63,94,0.3)]" : "border-white/10 bg-black/40 text-fuchsia-200/75 hover:border-fuchsia-400/50 hover:text-white"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-xs font-bold",
											children: lvl.level
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] leading-tight line-clamp-1",
											children: lvl.label
										})]
									}, lvl.level);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-fuchsia-100/75 leading-snug",
								children: intensityMeta.description
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-fuchsia-500/25 bg-[#0C0617]/85 p-3.5 space-y-2.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									className: "text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase",
									children: [
										"Roast Style (",
										visibleStyles.length - 1,
										" Styles + Auto)"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[11px] text-fuchsia-200",
									children: activeStyle
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1",
								children: visibleStyles.map((styleOpt) => {
									const selected = activeStyle === styleOpt.id;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void updatePreferences({ savageStyle: styleOpt.id }),
										title: styleOpt.hint,
										className: `min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-medium transition-all ${selected ? "border-fuchsia-400 bg-fuchsia-600/30 text-white shadow-[0_0_12px_rgba(217,70,239,0.28)]" : "border-white/10 bg-black/40 text-fuchsia-100/75 hover:border-fuchsia-400/50 hover:text-white"}`,
										children: styleOpt.label
									}, styleOpt.id);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-2.5 border-t border-fuchsia-500/20 flex flex-wrap items-center justify-between gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] font-semibold text-fuchsia-100",
											children: ["Comedy Memory: ", comedyMemoryEnabled ? "ON" : "OFF"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[10px] text-fuchsia-200/65",
											children: "Harmless running jokes only — never personal or sensitive data"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !savageAdminConfig.comedyMemoryEnabled,
											onClick: () => void updatePreferences({ savageComedyMemory: !(preferences.savageComedyMemory !== false) }),
											className: "min-h-[34px] px-2.5 py-1 rounded-lg border border-fuchsia-400/35 bg-black/40 text-[11px] font-mono text-fuchsia-200 disabled:opacity-45",
											children: preferences.savageComedyMemory !== false ? "Disable" : "Enable"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: clearingMemory,
											onClick: () => void handleClearComedyMemory(),
											className: "min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-500/40 bg-rose-950/40 text-[11px] font-mono text-rose-200 hover:bg-rose-900/50 disabled:opacity-50",
											children: clearingMemory ? "Clearing..." : "Clear Memory"
										})]
									}),
									memoryNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "w-full text-[11px] text-emerald-300 font-mono",
										children: memoryNotice
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pt-2.5 border-t border-fuchsia-500/20 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[11px] font-semibold text-fuchsia-100",
										children: ["Profanity: ", profanityEnabled ? "ON" : "OFF"]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[10px] text-fuchsia-200/65",
										children: "Optional mild playful slang only — zero hate, abuse, or roasting when upset"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void updatePreferences({ savageProfanityEnabled: !profanityEnabled }),
									className: `min-h-[34px] px-3 py-1 rounded-lg border text-[11px] font-mono shrink-0 transition-colors ${profanityEnabled ? "border-rose-400/70 bg-rose-600/25 text-rose-100" : "border-white/15 bg-black/40 text-slate-300 hover:border-fuchsia-400/45"}`,
									children: profanityEnabled ? "ON" : "OFF"
								})]
							})
						]
					}),
					featureFlags.voiceAssistant && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-fuchsia-500/30 bg-[#0D0619]/90 p-3.5 space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-4 h-4 text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "text-[11px] font-mono tracking-[0.16em] text-fuchsia-300 uppercase",
										children: "Savage Voice Controls"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[10px] text-fuchsia-200/85 uppercase",
									children: continuousVoiceActive ? jarvisState === "USER_SPEAKING" ? "HEARING YOU" : isSpeaking ? "SPEAKING" : "LISTENING" : isSpeaking ? "SPEAKING" : "VOICE READY"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "h-9 rounded-xl border border-fuchsia-500/20 bg-black/45 px-3 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center gap-1 h-5 flex-1",
									children: Array.from({ length: 14 }).map((_, idx) => {
										const scale = continuousVoiceActive || isSpeaking ? Math.max(.22, Math.min(1, .25 + audioLevel * (.65 + idx % 4 * .25))) : .18;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "flex-1 rounded-full transition-transform duration-100",
											style: {
												height: "100%",
												transform: `scaleY(${scale})`,
												background: idx % 2 === 0 ? "linear-gradient(to top, #9333EA, #E879F9)" : "linear-gradient(to top, #F43F5E, #FB7185)"
											}
										}, idx);
									})
								}), liveUserTranscript && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] text-fuchsia-200 truncate max-w-[140px]",
									children: liveUserTranscript
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										hapticTap(10);
										if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
										toggleContinuousVoice();
									},
									className: `min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${continuousVoiceActive ? "border-rose-400 bg-rose-600/30 text-white shadow-[0_0_16px_rgba(244,63,94,0.35)]" : "border-fuchsia-400/50 bg-fuchsia-600/20 text-fuchsia-100 hover:border-fuchsia-300"}`,
									children: continuousVoiceActive ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "w-4 h-4 text-rose-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Stop Mic" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4 text-fuchsia-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Roast Mic" })] })
								}), isSpeaking ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: stopSpeaking,
									className: "min-h-[44px] px-3 py-2 rounded-xl border border-rose-400/70 bg-rose-950/60 text-xs font-semibold text-rose-100 inline-flex items-center justify-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-4 h-4 text-rose-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Stop Speaking" })]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										hapticTap(10);
										if (!preferences.quietMode) faizaVoicePlayer.unlockAudio();
										if (!isSavageModeActive) activateSavageMode({ switchAvatar: true });
										setCallModeOpen(true);
									},
									className: "min-h-[44px] px-3 py-2 rounded-xl border border-purple-400/50 bg-[#180A29] text-xs font-semibold text-purple-100 hover:border-fuchsia-400 inline-flex items-center justify-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneCall, { className: "w-4 h-4 text-fuchsia-300" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Live Call Mode" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5 pt-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "block text-[10px] font-mono text-fuchsia-200/75 uppercase",
										children: "Voice Attitude"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 gap-1.5",
										children: SAVAGE_VOICE_PERSONALITIES.map((vp) => {
											const selected = activeVoicePersonality === vp.id;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void updatePreferences({ savageVoicePersonality: vp.id }),
												className: `min-h-[38px] px-2.5 py-1.5 rounded-lg border text-left transition-colors ${selected ? "border-fuchsia-400 bg-fuchsia-600/25 text-white" : "border-white/10 bg-black/35 text-fuchsia-200/75 hover:text-white"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] font-semibold truncate",
													children: vp.label
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[10px] opacity-70 truncate",
													children: vp.tagline
												})]
											}, vp.id);
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[10px] text-fuchsia-200/60 leading-snug pt-0.5",
										children: [
											"Emotion voice style (",
											currentVoiceStyle,
											") is sent via Gemini TTS metadata; browser speech fallback uses standard rate/pitch without full vocal-emotion modulation."
										]
									})
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `${mobilePanel === "chat" || keyboardOpen ? "flex" : "hidden lg:flex"} flex-1 flex-col min-w-0 min-h-0 bg-[#06030C]`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "shrink-0 px-3.5 sm:px-6 py-3 border-b border-fuchsia-500/20 bg-[#0A0515]/90 flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
								className: "font-display text-sm sm:text-base font-bold text-white flex items-center gap-2 truncate",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "🔥"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "truncate",
									children: "FAIZA SAVAGE MODE"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs text-fuchsia-200/80 truncate",
								children: [
									activeTier,
									" (Lv.",
									activeIntensity,
									") · ",
									activeStyle,
									" · Mood: ",
									currentFaizaEmotion
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setSessionDrawerOpen(true),
								className: "min-h-[40px] px-3 py-1.5 rounded-xl border border-white/15 bg-[#120821] text-xs text-fuchsia-100 hover:border-fuchsia-400/60",
								children: "Threads"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									createNewConversation().then(() => activateSavageMode({ navigate: true }));
								},
								className: "min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-fuchsia-400/50 bg-[#190929] text-xs font-semibold text-fuchsia-200 hover:border-rose-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquarePlus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "New Roast" })]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "lg:hidden shrink-0 px-3 py-2 border-b border-fuchsia-500/15 bg-[#0A0514]/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar",
						children: SAVAGE_QUICK_ACTIONS.map((act) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isStreaming,
							onClick: () => void handleQuickAction(act.id, act.prompt, act.expression),
							className: "min-h-[36px] px-2.5 py-1 rounded-lg border border-fuchsia-500/35 bg-[#140722] text-[11px] font-semibold text-fuchsia-100 whitespace-nowrap shrink-0 inline-flex items-center gap-1 disabled:opacity-50",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: act.emoji }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: act.label })]
						}, act.id))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatStream, {
						themeVariant: "savage",
						savageReactionLabel: currentExpression,
						onStartEdit: (msg) => {
							setEditingMessage(msg);
							setDraftText(msg.content);
						}
					}),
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
			})
		]
	});
};
export { SavagePage };
