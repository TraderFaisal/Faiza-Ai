import { c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { t as ArrowLeft } from "./arrow-left-Dv1ouJco.js";
import { Ct as MicOff, F as Volume2, Ht as Globe, M as Wrench, P as VolumeX, St as Mic, i as FaizaAutomationPanel, mt as Pause, o as HologramStage, rt as Send, st as RefreshCw, ut as Play } from "./index-DypMjaRc.js";
import { Z as detectBusinessVoiceCommand, gt as startContinuousVadCall, lt as connectLiveVoiceSession, m as loadGirlfriendUltraSettings, nt as parseVoiceConfirmation, r as useFaiza, vt as faizaVoicePlayer, xt as apiClient } from "./FaizaContext-CnRDdlk4.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Captions = createLucideIcon("captions", [["rect", {
	width: "18",
	height: "14",
	x: "3",
	y: "5",
	rx: "2",
	ry: "2",
	key: "12ruh7"
}], ["path", {
	d: "M7 15h4M15 15h2M7 11h2M13 11h4",
	key: "1ueiar"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var PhoneOff = createLucideIcon("phone-off", [
	["path", {
		d: "M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272",
		key: "1wngk7"
	}],
	["path", {
		d: "M22 2 2 22",
		key: "y4kqgn"
	}],
	["path", {
		d: "M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473",
		key: "10hv5p"
	}]
]);
// src/pages/Voice/VoiceModeOverlay.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function getCallStateLabel(state) {
	switch (state) {
		case "USER_SPEAKING": return "HEARING YOUR VOICE...";
		case "LISTENING": return "LISTENING TO YOU...";
		case "TRANSCRIBING": return "TRANSCRIBING SPEECH...";
		case "ANALYZING": return "ANALYZING CONTEXT...";
		case "THINKING": return "FAIZA IS THINKING...";
		case "SEARCHING": return "SEARCHING LIVE SOURCES...";
		case "TOOL_EXECUTING":
		case "EXECUTING": return "EXECUTING ASSISTANT TOOL...";
		case "SPEAKING": return "FAIZA IS SPEAKING";
		case "INTERRUPTED": return "INTERRUPTED · LISTENING TO YOU";
		case "WAITING_FOR_USER": return "HANDS-FREE · LISTENING FOR VOICE";
		case "QUIET_MODE": return "QUIET MODE · SPEECH MUTED";
		case "OFFLINE": return "SYSTEM OFFLINE";
		case "ERROR": return "VOICE ATTENTION NEEDED";
		default: return "CALL CONNECTED · SPEAK NATURALLY";
	}
}
function formatCallDuration(seconds) {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
var VoiceModeOverlay = () => {
	const { callModeOpen, setCallModeOpen, jarvisState, setJarvisState, currentEmotion, activeTools, audioLevel, setAudioLevel, avatarGesture, avatarMode, setAvatarMode, restorePreviousAvatarMode, setActivePage, preferences, updatePreferences, activeConversationId, health, refreshHealth, sendMessage, speakText, stopSpeaking, stopGeneration, isSpeaking, isStreaming, streamingText, executeClientAction, applyLiveConversation, applyLiveVoiceTurn, refreshAssistantItems, emergencyStopAll, agentSession, stopDeviceAgent, confirmAgentAction, cancelAgentAction, selectAgentContact, retryAgentPermission, dismissAgentPanel, isIslamicModeActive, madhhabPreference, islamicIncludeTransliteration, isBusinessModeActive, activateBusinessMode, deactivateBusinessMode, isSavageModeActive, isUltronModeActive, ultronSettings, ultronSuccessActive, setUltronFullscreenOpen, openSettingsTab, chatError } = useFaiza();
	const [muted, setMuted] = (0, import_react.useState)(false);
	const [paused, setPaused] = (0, import_react.useState)(false);
	const [showCaptions, setShowCaptions] = (0, import_react.useState)(true);
	const [callSeconds, setCallSeconds] = (0, import_react.useState)(0);
	const [userTranscript, setUserTranscript] = (0, import_react.useState)("");
	const [faizaCaption, setFaizaCaption] = (0, import_react.useState)("");
	const [voiceError, setVoiceError] = (0, import_react.useState)(null);
	const [liveSpeaking, setLiveSpeaking] = (0, import_react.useState)(false);
	const [liveBrainNonce, setLiveBrainNonce] = (0, import_react.useState)(0);
	const controllerRef = (0, import_react.useRef)(null);
	const liveCtrlRef = (0, import_react.useRef)(null);
	const callOpenRef = (0, import_react.useRef)(callModeOpen);
	const prefsRef = (0, import_react.useRef)(preferences);
	const activeConvRef = (0, import_react.useRef)(activeConversationId);
	const busyRef = (0, import_react.useRef)(false);
	const speakingRef = (0, import_react.useRef)(false);
	const proactiveSentForPauseRef = (0, import_react.useRef)(false);
	const sendMessageRef = (0, import_react.useRef)(sendMessage);
	const speakTextRef = (0, import_react.useRef)(speakText);
	const stopSpeakingRef = (0, import_react.useRef)(stopSpeaking);
	const stopGenerationRef = (0, import_react.useRef)(stopGeneration);
	const isStreamingRef = (0, import_react.useRef)(isStreaming);
	const liveSpeakingRef = (0, import_react.useRef)(liveSpeaking);
	const agentSessionRef = (0, import_react.useRef)(agentSession);
	const isIslamicModeRef = (0, import_react.useRef)(isIslamicModeActive);
	const isBusinessModeRef = (0, import_react.useRef)(isBusinessModeActive);
	const isSavageModeRef = (0, import_react.useRef)(isSavageModeActive);
	const avatarModeRef = (0, import_react.useRef)(avatarMode);
	const madhhabRef = (0, import_react.useRef)(madhhabPreference);
	const islamicTranslitRef = (0, import_react.useRef)(islamicIncludeTransliteration);
	callOpenRef.current = callModeOpen;
	prefsRef.current = preferences;
	activeConvRef.current = activeConversationId;
	speakingRef.current = isSpeaking;
	liveSpeakingRef.current = liveSpeaking;
	sendMessageRef.current = sendMessage;
	speakTextRef.current = speakText;
	stopSpeakingRef.current = stopSpeaking;
	stopGenerationRef.current = stopGeneration;
	isStreamingRef.current = isStreaming;
	agentSessionRef.current = agentSession;
	isIslamicModeRef.current = isIslamicModeActive;
	isBusinessModeRef.current = isBusinessModeActive;
	isSavageModeRef.current = isSavageModeActive;
	avatarModeRef.current = avatarMode;
	madhhabRef.current = madhhabPreference;
	islamicTranslitRef.current = islamicIncludeTransliteration;
	const cleanupCall = (0, import_react.useCallback)(() => {
		liveCtrlRef.current?.destroy();
		liveCtrlRef.current = null;
		controllerRef.current?.destroy();
		controllerRef.current = null;
		busyRef.current = false;
		proactiveSentForPauseRef.current = false;
		setLiveSpeaking(false);
		stopSpeaking();
		stopGeneration();
		setAudioLevel(0);
		setPaused(false);
		setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "READY");
	}, [
		setAudioLevel,
		setJarvisState,
		stopGeneration,
		stopSpeaking
	]);
	(0, import_react.useEffect)(() => {
		controllerRef.current?.setAssistantBusy(isStreaming || busyRef.current);
	}, [isStreaming]);
	(0, import_react.useEffect)(() => {
		controllerRef.current?.setAssistantSpeaking(isSpeaking || liveSpeaking);
	}, [isSpeaking, liveSpeaking]);
	(0, import_react.useEffect)(() => {
		controllerRef.current?.setMuted(muted);
		liveCtrlRef.current?.setMuted(muted);
	}, [muted]);
	(0, import_react.useEffect)(() => {
		liveCtrlRef.current?.setOutputMuted(preferences.quietMode);
	}, [preferences.quietMode]);
	(0, import_react.useEffect)(() => {
		if (!callModeOpen) {
			setCallSeconds(0);
			return;
		}
		const timer = setInterval(() => {
			setCallSeconds((s) => s + 1);
		}, 1e3);
		return () => clearInterval(timer);
	}, [callModeOpen]);
	const isDisconnected = health?.geminiApi === "DISCONNECTED" || jarvisState === "OFFLINE";
	(0, import_react.useEffect)(() => {
		if (!callModeOpen || isDisconnected) {
			if (!callModeOpen) cleanupCall();
			return;
		}
		let cancelled = false;
		setVoiceError(null);
		setUserTranscript("");
		setFaizaCaption("");
		setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
		const handleUtterance = async (transcript) => {
			if (!callOpenRef.current || busyRef.current) return;
			busyRef.current = true;
			proactiveSentForPauseRef.current = false;
			controllerRef.current?.setAssistantBusy(true);
			setVoiceError(null);
			setUserTranscript(transcript);
			setFaizaCaption("");
			setJarvisState("THINKING");
			try {
				const result = await sendMessageRef.current({
					text: transcript,
					isVoiceOrCallMode: true,
					speakResponse: !prefsRef.current.quietMode
				});
				if (!callOpenRef.current) return;
				if (result?.text) setFaizaCaption(result.text);
			} finally {
				busyRef.current = false;
				controllerRef.current?.setAssistantBusy(false);
				controllerRef.current?.setAssistantSpeaking(false);
				if (callOpenRef.current) setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
			}
		};
		const handleSilence = async (silentSec) => {
			if (!callOpenRef.current || busyRef.current || speakingRef.current) return;
			const p = prefsRef.current;
			if (p.quietMode || p.silenceBehavior === "Silent") return;
			if (silentSec < Math.max(6, Number(p.silenceTimeoutSec) || 16) || proactiveSentForPauseRef.current) return;
			proactiveSentForPauseRef.current = true;
			busyRef.current = true;
			controllerRef.current?.setAssistantBusy(true);
			try {
				const res = await apiClient.requestProactiveCallPrompt(activeConvRef.current);
				if (callOpenRef.current && res.shouldSpeak && res.text.trim() && !prefsRef.current.quietMode) {
					setFaizaCaption(res.text);
					controllerRef.current?.setAssistantSpeaking(true);
					await speakTextRef.current(res.text);
					controllerRef.current?.setAssistantSpeaking(false);
				}
			} catch {} finally {
				busyRef.current = false;
				controllerRef.current?.setAssistantBusy(false);
				if (callOpenRef.current) setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
			}
		};
		const startVadFallback = () => {
			if (cancelled || !callOpenRef.current) return;
			startContinuousVadCall({
				onLevel: setAudioLevel,
				onVoiceActivityStart: () => {
					proactiveSentForPauseRef.current = false;
					setVoiceError(null);
					setJarvisState("USER_SPEAKING");
				},
				onBargeIn: () => {
					stopSpeakingRef.current();
					if (isStreamingRef.current) stopGenerationRef.current();
					busyRef.current = false;
					proactiveSentForPauseRef.current = false;
					setPaused(false);
					setJarvisState("INTERRUPTED");
					setTimeout(() => {
						if (callOpenRef.current) setJarvisState("USER_SPEAKING");
					}, 180);
				},
				onTranscribingStart: () => {
					setJarvisState("TRANSCRIBING");
				},
				onTranscribingEnd: (didCapture) => {
					if (!didCapture && callOpenRef.current && !busyRef.current) setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
				},
				onUtteranceCaptured: (transcript) => {
					handleUtterance(transcript);
				},
				onSilenceTick: (silentSec) => {
					handleSilence(silentSec);
				},
				onError: (errMsg) => {
					setVoiceError(errMsg);
					if (/permission|unable to access microphone/i.test(errMsg)) setJarvisState("ERROR");
					else if (callOpenRef.current && !busyRef.current) setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
				}
			}).then((ctrl) => {
				if (cancelled) ctrl.destroy();
				else {
					controllerRef.current = ctrl;
					ctrl.setMuted(muted);
				}
			});
		};
		const gfSettings = loadGirlfriendUltraSettings();
		const isLiveSavage = !isBusinessModeRef.current && !isIslamicModeRef.current && prefsRef.current.savageModeEnabled !== false && isSavageModeRef.current;
		const isLiveGirlfriend = !isBusinessModeRef.current && !isIslamicModeRef.current && !isLiveSavage && avatarModeRef.current === "girlfriend" && gfSettings.enabled !== false;
		connectLiveVoiceSession({
			conversationId: activeConvRef.current,
			quietMode: prefsRef.current.quietMode,
			businessMode: isBusinessModeRef.current,
			islamicMode: !isBusinessModeRef.current && isIslamicModeRef.current,
			savageMode: isLiveSavage,
			girlfriendMode: isLiveGirlfriend,
			gfNickname: isLiveGirlfriend ? gfSettings.nickname : void 0,
			gfPreset: isLiveGirlfriend ? gfSettings.personalityPreset : void 0,
			savageIntensity: prefsRef.current.savageIntensity ?? 4,
			savageStyle: prefsRef.current.savageStyle,
			savageVoicePersonality: prefsRef.current.savageVoicePersonality ?? "Savage Queen",
			madhhabPreference: madhhabRef.current,
			includeTransliteration: islamicTranslitRef.current,
			onLevel: setAudioLevel,
			onInputTranscript: (text) => {
				setVoiceError(null);
				setUserTranscript(text);
				setJarvisState("USER_SPEAKING");
				if (/\b(faiza\s*,?\s*stop|stop\s+automation|emergency\s+stop|stop\s+sharing)\b/i.test(text)) {
					emergencyStopAll("Voice Call stop command");
					return;
				}
				const businessCmd = detectBusinessVoiceCommand(text);
				if (businessCmd === "activate" && !isBusinessModeRef.current) {
					activateBusinessMode({ switchAvatar: true });
					liveCtrlRef.current?.interruptOutput();
					setLiveBrainNonce((n) => n + 1);
					return;
				}
				if (businessCmd === "deactivate" && isBusinessModeRef.current) {
					deactivateBusinessMode();
					liveCtrlRef.current?.interruptOutput();
					setLiveBrainNonce((n) => n + 1);
					return;
				}
				if (agentSessionRef.current?.state === "WAITING_FOR_CONFIRMATION") {
					const verdict = parseVoiceConfirmation(text);
					if (verdict === "confirm") {
						liveCtrlRef.current?.interruptOutput();
						confirmAgentAction();
					} else if (verdict === "cancel") {
						liveCtrlRef.current?.interruptOutput();
						cancelAgentAction();
					}
				}
			},
			onOutputTranscript: (text) => {
				setFaizaCaption(text);
			},
			onSpeakingChange: (speaking) => {
				liveSpeakingRef.current = speaking;
				setLiveSpeaking(speaking);
				if (callOpenRef.current) setJarvisState(speaking ? "SPEAKING" : prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
			},
			onInterrupted: () => {
				liveSpeakingRef.current = false;
				setLiveSpeaking(false);
				setPaused(false);
				setJarvisState("INTERRUPTED");
				setTimeout(() => {
					if (callOpenRef.current) setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
				}, 160);
			},
			onTurnComplete: () => {
				if (callOpenRef.current && !liveSpeakingRef.current) setJarvisState(prefsRef.current.quietMode ? "QUIET_MODE" : "WAITING_FOR_USER");
			},
			onConversation: applyLiveConversation,
			onSavedTurn: (payload) => {
				applyLiveVoiceTurn(payload.conversationId, payload.userMessage, payload.assistantMessage);
			},
			onTool: () => {
				refreshAssistantItems();
			},
			onAction: executeClientAction,
			onStatus: (state) => {
				if (state === "TOOL_EXECUTING") setJarvisState("TOOL_EXECUTING");
			},
			onDisconnected: () => {
				liveCtrlRef.current = null;
				setLiveSpeaking(false);
				if (!cancelled && callOpenRef.current) startVadFallback();
			},
			onError: (errMsg) => {
				setVoiceError(errMsg);
				if (/permission|unable to access microphone/i.test(errMsg)) setJarvisState("ERROR");
			}
		}).then((res) => {
			if (cancelled) {
				if (res.mode === "live") res.controller.destroy();
				return;
			}
			if (res.mode === "live") {
				liveCtrlRef.current = res.controller;
				res.controller.setMuted(muted);
				return;
			}
			if (/permission|unable to access microphone/i.test(res.reason)) {
				setVoiceError(res.reason);
				setJarvisState("ERROR");
				return;
			}
			startVadFallback();
		});
		return () => {
			cancelled = true;
			liveCtrlRef.current?.destroy();
			liveCtrlRef.current = null;
			controllerRef.current?.destroy();
			controllerRef.current = null;
		};
	}, [
		callModeOpen,
		isDisconnected,
		liveBrainNonce
	]);
	const togglePauseSpeech = () => {
		if (faizaVoicePlayer.getPaused()) {
			faizaVoicePlayer.resume();
			setPaused(false);
		} else {
			faizaVoicePlayer.pause();
			setPaused(true);
		}
	};
	const handleClose = () => {
		cleanupCall();
		setCallModeOpen(false);
	};
	if (!callModeOpen) return null;
	const isWaveActive = jarvisState === "LISTENING" || jarvisState === "USER_SPEAKING" || jarvisState === "INTERRUPTED" || jarvisState === "SPEAKING" || jarvisState === "THINKING" || jarvisState === "SEARCHING" || jarvisState === "TOOL_EXECUTING" || jarvisState === "EXECUTING";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "dialog",
		"aria-modal": "true",
		"aria-label": "FAIZA Live Call Mode",
		className: "fixed inset-0 z-50 bg-[#070911] text-[#EAF0FA] flex flex-col justify-between gap-2 p-3.5 sm:p-8 faiza-mobile-scroll",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none absolute inset-0",
				style: { background: "radial-gradient(circle at 50% 44%, rgba(23, 17, 42, 0.88) 0%, rgba(12, 18, 32, 0.48) 46%, rgba(7, 9, 17, 1) 82%)" }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 flex items-center justify-between gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleClose,
						className: "inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#8E9BB2] hover:text-[#EAF0FA] hover:bg-white/5 border border-white/10 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "hidden sm:inline",
							children: "Return to HUD"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-center",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-display text-sm tracking-[0.22em] text-[#F4F6FF]",
								children: "FAIZA CALL"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono text-xs text-[#67DFFF]",
								children: ["· ", formatCallDuration(callSeconds)]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-1 flex items-center justify-center flex-wrap gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								"aria-label": "Voice Persona",
								value: preferences.voiceId,
								onChange: (e) => void updatePreferences({ voiceId: e.target.value }),
								className: "rounded-lg border border-white/15 bg-[#0A0D16] px-2 py-0.5 font-mono text-[11px] text-[#67DFFF] focus:outline-none",
								children: [
									"Kore",
									"Zephyr",
									"Puck",
									"Charon",
									"Fenrir"
								].map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
									value: v,
									children: ["Voice: ", v]
								}, v))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono text-[11px] text-[#A2A8BC]",
								children: [
									isBusinessModeActive ? "BUSINESS BRAIN · " : isIslamicModeActive ? "ISLAMIC GUIDE · " : isSavageModeActive ? "SAVAGE MODE · " : isUltronModeActive ? "ULTRON MODE · " : "",
									preferences.voiceSpeed,
									"x · ",
									preferences.routingMode.toUpperCase(),
									currentEmotion && currentEmotion.emotion.toUpperCase() !== "NEUTRAL" ? ` · ${currentEmotion.emotion.toUpperCase()}` : ""
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setShowCaptions((v) => !v),
							"aria-label": showCaptions ? "Hide captions" : "Show captions",
							title: "Toggle Live Captions",
							className: `p-2 rounded-lg border text-xs transition-colors ${showCaptions ? "border-[#77DDF7]/40 text-[#77DDF7] bg-[#77DDF7]/10" : "border-white/10 text-[#8E9BB2] hover:text-[#EAF0FA]"}`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Captions, { className: "w-4 h-4" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								const nextQuiet = !preferences.quietMode;
								if (nextQuiet) stopSpeaking();
								updatePreferences({ quietMode: nextQuiet });
								setJarvisState(nextQuiet ? "QUIET_MODE" : "WAITING_FOR_USER");
							},
							"aria-label": preferences.quietMode ? "Disable Quiet Mode" : "Enable Quiet Mode",
							title: "Toggle Quiet Mode",
							className: `inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-mono transition-colors ${preferences.quietMode ? "border-[#B78CFF]/50 text-[#B78CFF] bg-[#B78CFF]/15" : "border-white/10 text-[#8E9BB2] hover:text-[#EAF0FA]"}`,
							children: [preferences.quietMode ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hidden sm:inline",
								children: preferences.quietMode ? "QUIET" : "VOICE ON"
							})]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 flex-1 flex flex-col items-center justify-center gap-3 sm:gap-4 py-1 sm:py-2 min-w-0 min-h-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HologramStage, {
						mode: avatarMode,
						state: isDisconnected ? "OFFLINE" : jarvisState,
						emotion: currentEmotion,
						audioLevel,
						isSpeaking: isSpeaking || liveSpeaking,
						isStreaming,
						hasError: Boolean(voiceError || chatError || isDisconnected),
						successActive: ultronSuccessActive,
						ultronSettings,
						gesture: avatarGesture,
						accentColor: preferences.accentColor,
						animationIntensity: preferences.animationIntensity,
						sizePx: 252,
						heightCss: "clamp(250px, 42dvh, 360px)",
						showModeSwitcher: true,
						onChangeMode: setAvatarMode,
						onOpenIslamicGuide: () => {
							setCallModeOpen(false);
							setActivePage("islamic");
						},
						onOpenBusinessDashboard: () => {
							setCallModeOpen(false);
							setActivePage("business");
						},
						onOpenSavageStudio: () => {
							setCallModeOpen(false);
							setActivePage("savage");
						},
						onOpenUltronSettings: () => {
							setCallModeOpen(false);
							openSettingsTab("APPEARANCE");
						},
						onOpenUltronFullscreen: () => {
							setCallModeOpen(false);
							setUltronFullscreenOpen(true);
						},
						onOpenUltronStudio: () => {
							setCallModeOpen(false);
							setActivePage("ultron");
						},
						onReturnPreviousMode: restorePreviousAvatarMode,
						onClick: () => {
							if (jarvisState === "SPEAKING") {
								stopSpeaking();
								setJarvisState("WAITING_FOR_USER");
							} else if (jarvisState === "LISTENING") controllerRef.current?.forceCommitUtterance();
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "h-10 flex items-center justify-center gap-1.5",
						"aria-hidden": "true",
						children: Array.from({ length: 28 }, (_, idx) => {
							const centerDist = Math.abs(idx - 13.5) / 14;
							const heightPct = jarvisState === "LISTENING" || jarvisState === "USER_SPEAKING" || jarvisState === "INTERRUPTED" || jarvisState === "SPEAKING" || jarvisState === "WAITING_FOR_USER" ? Math.max(14, Math.min(100, (1 - centerDist * .52) * (16 + audioLevel * 90))) : isWaveActive ? 26 + Math.sin(idx * .8) * 10 : 14;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "w-1 rounded-full transition-all duration-75",
								style: {
									height: `${heightPct}%`,
									backgroundColor: jarvisState === "LISTENING" || jarvisState === "USER_SPEAKING" || jarvisState === "INTERRUPTED" ? "#77DDF7" : jarvisState === "SPEAKING" ? "#F0A8D5" : jarvisState === "SEARCHING" || jarvisState === "EXECUTING" || jarvisState === "TOOL_EXECUTING" ? "#34D399" : "#B78CFF",
									opacity: jarvisState === "WAITING_FOR_USER" ? Math.max(.45, Math.min(.95, .45 + audioLevel)) : .92
								}
							}, idx);
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "w-full max-w-2xl px-4 py-3.5 sm:py-4 rounded-2xl border border-white/10 bg-[#0B101D]/80 backdrop-blur-md text-center space-y-2.5 min-h-[84px] max-h-[38dvh] sm:max-h-[34dvh] faiza-mobile-scroll",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-mono text-xs tracking-[0.2em] text-[#77DDF7]",
								children: getCallStateLabel(jarvisState)
							}),
							jarvisState === "SEARCHING" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "inline-flex items-center gap-1.5 font-mono text-[11px] text-[#77DDF7]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-3.5 h-3.5 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Checking live web information..." })]
							}),
							activeTools.length > 0 && (jarvisState === "EXECUTING" || jarvisState === "THINKING") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wrench, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: activeTools[activeTools.length - 1]?.name })]
							}),
							showCaptions && userTranscript && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								dir: "auto",
								className: "text-sm text-[#A2A8BC] italic faiza-multilingual-text whitespace-pre-wrap",
								children: [
									"“",
									userTranscript,
									"”"
								]
							}),
							showCaptions && (streamingText || faizaCaption) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								dir: "auto",
								className: "text-[15.5px] sm:text-lg text-[#F4F6FF] faiza-multilingual-text whitespace-pre-wrap",
								children: streamingText || faizaCaption
							}),
							voiceError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5 inline-block text-left max-w-md space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: voiceError }), /permission|microphone/i.test(voiceError) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#A2A8BC]",
									children: "Allow microphone access in your browser or Android app settings, then tap Reconnect or close & reopen Call Mode."
								})]
							}),
							isDisconnected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "pt-2",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void refreshHealth(),
									className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#111827] border border-white/15 hover:border-[#77DDF7]/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Reconnect Core" })]
								})
							})
						]
					})
				]
			}),
			agentSession && agentSession.state !== "IDLE" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative z-20 mb-3 w-full",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FaizaAutomationPanel, {
					session: agentSession,
					onStop: () => void stopDeviceAgent(),
					onDismiss: dismissAgentPanel,
					onConfirmSend: confirmAgentAction,
					onCancelConfirmation: cancelAgentAction,
					onSelectContact: selectAgentContact,
					onRetryPermission: retryAgentPermission
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 flex flex-wrap items-center justify-center gap-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							faizaVoicePlayer.unlockAudio();
							setMuted((m) => !m);
						},
						"aria-label": muted ? "Unmute microphone" : "Mute microphone",
						title: muted ? "Unmute Mic" : "Mute Mic",
						className: `w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${muted ? "bg-rose-500/20 border-rose-500/40 text-rose-300" : "bg-[#111827] border-white/15 text-[#EAF0FA] hover:border-[#77DDF7]/50"}`,
						children: muted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, { className: "w-5 h-5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-5 h-5" })
					}),
					(jarvisState === "LISTENING" || jarvisState === "USER_SPEAKING") && controllerRef.current && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							faizaVoicePlayer.unlockAudio();
							controllerRef.current?.forceCommitUtterance();
						},
						className: "px-5 h-12 rounded-full font-medium text-xs bg-[#77DDF7] text-[#070911] hover:bg-[#99e6fa] flex items-center gap-2 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Send Now" })]
					}),
					(jarvisState === "WAITING_FOR_USER" || jarvisState === "READY" || jarvisState === "ERROR") && !preferences.quietMode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							faizaVoicePlayer.unlockAudio();
							if (liveCtrlRef.current) liveCtrlRef.current.sendText("Say a brief friendly hello to confirm our live voice connection is crystal clear.");
							else speakText("I'm here and listening. How can I help you?");
						},
						className: "px-4 h-12 rounded-full font-medium text-xs bg-[#111827] border border-white/15 text-[#EAF0FA] hover:border-[#B78CFF]/60 flex items-center gap-2 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-4 h-4 text-[#F0A8D5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test FAIZA Voice" })]
					}),
					jarvisState === "SPEAKING" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [!liveSpeaking && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: togglePauseSpeech,
						"aria-label": paused ? "Resume FAIZA speech" : "Pause FAIZA speech",
						className: "w-12 h-12 rounded-full flex items-center justify-center bg-[#111827] border border-white/15 text-[#EAF0FA] hover:border-[#B78CFF]/60",
						children: paused ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-5 h-5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							liveCtrlRef.current?.interruptOutput();
							setLiveSpeaking(false);
							stopSpeaking();
							setPaused(false);
							setJarvisState("WAITING_FOR_USER");
						},
						"aria-label": "Interrupt FAIZA speech",
						className: "px-5 h-12 rounded-full flex items-center gap-2 bg-[#17112A] border border-[#F0A8D5]/45 text-[#F0A8D5] hover:border-[#F0A8D5] text-xs font-medium",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Interrupt" })]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleClose,
						"aria-label": "End Call",
						title: "End Call",
						className: "px-5 h-12 rounded-full flex items-center gap-2 bg-rose-500/20 border border-rose-500/45 text-rose-300 hover:bg-rose-500/30 transition-colors text-xs font-medium",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneOff, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "End Call" })]
					})
				]
			})
		]
	});
};
export { VoiceModeOverlay };
