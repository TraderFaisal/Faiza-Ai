import { c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { $t as Compass, H as Sun, K as Sparkles, Rt as HeartHandshake, dt as PhoneCall, g as ChatComposer, mn as BookOpen, o as HologramStage, p as ChatStream, vt as Moon, wt as MessageSquarePlus } from "./index-Cc46zSvl.js";
import { t as MessageCircle } from "./message-circle-DdiANwA0.js";
import { t as Users } from "./users-CKiaATYs.js";
import { r as useFaiza } from "./FaizaContext-DW5sXC9H.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Landmark = createLucideIcon("landmark", [
	["path", {
		d: "M10 18v-7",
		key: "wt116b"
	}],
	["path", {
		d: "M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z",
		key: "1m329m"
	}],
	["path", {
		d: "M14 18v-7",
		key: "vav6t3"
	}],
	["path", {
		d: "M18 18v-7",
		key: "aexdmj"
	}],
	["path", {
		d: "M3 22h18",
		key: "8prr45"
	}],
	["path", {
		d: "M6 18v-7",
		key: "1ivflk"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Scale = createLucideIcon("scale", [
	["path", {
		d: "m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z",
		key: "7g6ntu"
	}],
	["path", {
		d: "m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z",
		key: "ijws7r"
	}],
	["path", {
		d: "M7 21h10",
		key: "1b0cd5"
	}],
	["path", {
		d: "M12 3v18",
		key: "108xh3"
	}],
	["path", {
		d: "M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2",
		key: "3gwbw2"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ScrollText = createLucideIcon("scroll-text", [
	["path", {
		d: "M15 12h-5",
		key: "r7krc0"
	}],
	["path", {
		d: "M15 8h-5",
		key: "1khuty"
	}],
	["path", {
		d: "M19 17V5a2 2 0 0 0-2-2H4",
		key: "zz82l3"
	}],
	["path", {
		d: "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3",
		key: "1ph1d7"
	}]
]);
// src/pages/Islamic/IslamicGuidePage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var MADHHAB_OPTIONS = [
	{
		id: "General",
		label: "General (All 4)"
	},
	{
		id: "Hanafi",
		label: "Hanafi"
	},
	{
		id: "Maliki",
		label: "Maliki"
	},
	{
		id: "Shafi'i",
		label: "Shafi'i"
	},
	{
		id: "Hanbali",
		label: "Hanbali"
	}
];
var ISLAMIC_TOPICS = [
	{
		id: "Quran & Tafsir",
		label: "Quran & Tafsir",
		subtitle: "Original Arabic, meaning & Tafsir",
		icon: BookOpen,
		prompt: "সূরা ফাতিহার মূল আরবি, বাংলা উচ্চারণ, অর্থ ও সংক্ষিপ্ত তাফসির বুঝিয়ে বলো।"
	},
	{
		id: "Sahih Hadith",
		label: "Sahih Hadith",
		subtitle: "Verified collections & explanation",
		icon: ScrollText,
		prompt: "নিয়তের গুরুত্ব সম্পর্কে সহিহ বুখারির প্রথম হাদিসটির মূল শিক্ষা সহজ বাংলায় বলো।"
	},
	{
		id: "Salah & Wudu",
		label: "Salah & Wudu",
		subtitle: "Step-by-step prayer & purification",
		icon: Sun,
		prompt: "সহজভাবে সঠিক নিয়মে ওযু এবং নামাজ আদায়ের মৌলিক ধাপগুলো বুঝিয়ে দাও।"
	},
	{
		id: "Daily Duas & Adhkar",
		label: "Daily Duas & Adhkar",
		subtitle: "Morning, evening & daily supplications",
		icon: Sparkles,
		prompt: "সকাল-সন্ধ্যার নির্ভরযোগ্য কিছু মাসনুন দোয়া আরবি, উচ্চারণ ও বাংলা অর্থসহ দাও।"
	},
	{
		id: "Seerah of Prophet ﷺ",
		label: "Seerah of Prophet ﷺ",
		subtitle: "Life, mercy & character lessons",
		icon: HeartHandshake,
		prompt: "রাসূলুল্লাহ ﷺ-এর চরিত্র, ধৈর্য ও মানুষের সাথে সদ্ব্যবহার সম্পর্কে একটি সুন্দর শিক্ষা বলো।"
	},
	{
		id: "Sawm & Ramadan",
		label: "Sawm & Ramadan",
		subtitle: "Fasting rules, virtues & preparation",
		icon: Moon,
		prompt: "রোজা ভঙ্গের কারণ এবং রোজার আদব ও ফজিলত সম্পর্কে নির্ভরযোগ্য দলিলসহ বুঝিয়ে বলো।"
	},
	{
		id: "Zakat & Sadaqah",
		label: "Zakat & Sadaqah",
		subtitle: "Nisab, eligibility & charity adab",
		icon: Scale,
		prompt: "যাকাত ফরজ হওয়ার মৌলিক শর্ত, নিসাব এবং যাকাত বণ্টনের খাতগুলো সংক্ষেপে বুঝিয়ে বলো।"
	},
	{
		id: "Hajj & Umrah",
		label: "Hajj & Umrah",
		subtitle: "Pillars, Ihram & spiritual preparation",
		icon: Landmark,
		prompt: "উমরাহ পালনের মৌলিক ফরজ ও সুন্নাহ ধাপগুলো সহজভাবে সাজিয়ে বলো।"
	},
	{
		id: "Halal, Haram & Fiqh",
		label: "Halal & Fiqh",
		subtitle: "Daily rulings & Madhhab clarity",
		icon: Compass,
		prompt: "হালাল উপার্জনের গুরুত্ব এবং দৈনন্দিন লেনদেনে সতর্কতা সম্পর্কে কুরআন ও হাদিসের আলোকে বলো।"
	},
	{
		id: "Family & Islamic Adab",
		label: "Family & Adab",
		subtitle: "Parents, marriage & good character",
		icon: Users,
		prompt: "মা-বাবার সাথে সদ্ব্যবহার ও পরিবারের প্রতি দায়িত্ব সম্পর্কে ইসলামের নির্দেশনা কী?"
	}
];
var QUICK_ISLAMIC_PROMPTS = [
	"ঘুমের আগে পড়ার সহিহ দোয়া আরবি ও উচ্চারণসহ দাও",
	"আয়াতুল কুরসির বাংলা অর্থ ও ফজিলত কী?",
	"মন খারাপ বা দুশ্চিন্তা হলে ইসলামে কী করণীয়?",
	"নতুনদের জন্য নামাজ শেখার সহজ গাইড দাও",
	"Explain the etiquette of making Dua respectfully"
];
var IslamicGuidePage = () => {
	const { islamicModeGlobal, setIslamicModeGlobal, islamicTopic, setIslamicTopic, madhhabPreference, setMadhhabPreference, islamicIncludeTransliteration, setIslamicIncludeTransliteration, setCallModeOpen, toggleContinuousVoice, continuousVoiceActive, sendMessage, isStreaming, createNewConversation, setSessionDrawerOpen, setActivePage, jarvisState, currentEmotion, audioLevel, avatarGesture, restorePreviousAvatarMode, preferences } = useFaiza();
	const [editingMessage, setEditingMessage] = (0, import_react.useState)(null);
	const [draftText, setDraftText] = (0, import_react.useState)("");
	const [controlsFocused, setControlsFocused] = (0, import_react.useState)(false);
	const askWithIslamicContext = async (prompt, topicOverride) => {
		if (isStreaming) return;
		await sendMessage({
			text: prompt,
			companionContext: {
				mode: "islamic",
				islamicTopic: topicOverride ?? islamicTopic ?? void 0,
				madhhabPreference,
				includeTransliteration: islamicIncludeTransliteration
			}
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 faiza-mobile-scroll lg:overflow-hidden bg-[#070810] text-[#F4F6FF]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			onFocusCapture: () => setControlsFocused(true),
			onBlurCapture: (e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setControlsFocused(false);
			},
			className: `w-full lg:w-[390px] xl:w-[420px] shrink-0 lg:overflow-y-auto lg:overscroll-contain border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0A0D16]/90 p-4 sm:p-5 space-y-5 lg:max-h-none ${controlsFocused ? "" : "max-lg:[[data-keyboard-open='true']_&]:hidden"}`,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-emerald-400/25 bg-[#08131B]/90 p-4 space-y-3.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
									className: "font-display text-base font-semibold text-[#F4F6FF]",
									children: "FAIZA Islamic Guide"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setIslamicModeGlobal(!islamicModeGlobal),
									className: `min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${islamicModeGlobal ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200" : "border-white/15 bg-[#070810] text-[#A2A8BC] hover:text-[#F4F6FF]"}`,
									children: islamicModeGlobal ? "Active Everywhere" : "Enable Everywhere"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#A2A8BC]",
								children: "Quran, Sahih Hadith & Classical Tafsir · AI Learning Assistant"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HologramStage, {
							mode: "islamic",
							state: jarvisState,
							emotion: currentEmotion,
							audioLevel,
							gesture: avatarGesture,
							accentColor: preferences.accentColor,
							animationIntensity: preferences.animationIntensity,
							sizePx: 172,
							heightCss: "clamp(180px, 26dvh, 240px)",
							showStateBadge: true,
							onReturnPreviousMode: () => {
								restorePreviousAvatarMode();
								setActivePage("hud");
							},
							onClick: () => setCallModeOpen(true)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setCallModeOpen(true),
								className: "min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-500 text-[#04120C] text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneCall, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Mode (বাংলা)" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void toggleContinuousVoice(),
								className: `min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${continuousVoiceActive ? "border-emerald-400 bg-emerald-500/15 text-emerald-200" : "border-white/15 bg-[#070810] text-[#F4F6FF] hover:border-emerald-400/50"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, { className: "w-4 h-4 text-emerald-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: continuousVoiceActive ? "Stop Mic" : "Hands-Free Mic" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2 pt-1 border-t border-white/10",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs text-[#A2A8BC]",
								children: "Arabic Bengali Pronunciation"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setIslamicIncludeTransliteration(!islamicIncludeTransliteration),
								className: `min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${islamicIncludeTransliteration ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200" : "border-white/10 bg-[#070810] text-[#A2A8BC]"}`,
								children: islamicIncludeTransliteration ? "উচ্চারণ ON" : "উচ্চারণ OFF"
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-xs font-medium text-[#A2A8BC]",
							children: "Fiqh & Madhhab Focus"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-[#6F768C]",
							children: "Balanced 4 Sunni Madhhabs"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5",
						children: MADHHAB_OPTIONS.map((m) => {
							const selected = madhhabPreference === m.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setMadhhabPreference(m.id),
								className: `min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium text-left whitespace-nowrap truncate transition-colors ${selected ? "border-emerald-400/65 bg-emerald-500/12 text-[#F4F6FF]" : "border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/25"}`,
								children: m.label
							}, m.id);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-xs font-medium text-[#A2A8BC]",
							children: "Islamic Learning Topics"
						}), islamicTopic && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setIslamicTopic(null),
							className: "text-xs text-emerald-300 hover:underline whitespace-nowrap",
							children: "Clear focus"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2",
						children: ISLAMIC_TOPICS.map((topic) => {
							const Icon = topic.icon;
							const active = islamicTopic === topic.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: isStreaming,
								onClick: () => {
									setIslamicTopic(topic.id);
									askWithIslamicContext(topic.prompt, topic.id);
								},
								className: `min-h-[46px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${active ? "border-emerald-400/65 bg-[#101421] text-[#F4F6FF]" : "border-white/10 bg-[#070810]/70 text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-white/20"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "w-8 h-8 rounded-lg bg-[#101421] border border-white/10 flex items-center justify-center shrink-0",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4 text-emerald-400" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-semibold truncate",
										children: topic.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-[#6F768C] truncate",
										children: topic.subtitle
									})]
								})]
							}, topic.id);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] leading-relaxed text-[#8E9BB2] border-t border-white/10 pt-3",
					children: "FAIZA Islamic Guide is an AI learning assistant, not a human Alim or Mufti. For personal fatwas, divorce, inheritance, or sensitive religious rulings, always consult a qualified local scholar."
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex-1 flex flex-col min-w-0 min-h-0 max-lg:min-h-[68dvh] bg-[#070810]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0A0D16]/85 flex flex-wrap items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-sm sm:text-base font-semibold text-[#F4F6FF] truncate",
							children: "Islamic Knowledge & Guidance"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#A2A8BC] truncate",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: islamicTopic || "All Authentic Topics" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: " · "
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [madhhabPreference, " Perspective"] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: " · "
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: islamicIncludeTransliteration ? "With Pronunciation" : "Standard Text" })
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setSessionDrawerOpen(true),
							className: "min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] whitespace-nowrap",
							children: "Threads"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								createNewConversation().then(() => setActivePage("islamic"));
							},
							className: "min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-400/45 bg-[#101421] text-xs font-medium text-emerald-300 hover:border-emerald-400 whitespace-nowrap",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageSquarePlus, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "New Session" })]
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#0A0D16]/45 flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-xs font-medium text-emerald-300 shrink-0 whitespace-nowrap",
						children: "Ask:"
					}), QUICK_ISLAMIC_PROMPTS.map((prompt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: isStreaming,
						onClick: () => void askWithIslamicContext(prompt),
						className: "min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 bg-[#101421] text-xs text-[#A2A8BC] hover:text-[#F4F6FF] hover:border-emerald-400/50 whitespace-nowrap shrink-0 transition-colors",
						children: prompt
					}, prompt))]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatStream, {
					mobileUnbounded: true,
					onStartEdit: (msg) => {
						setEditingMessage(msg);
						setDraftText(msg.content);
					}
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "shrink-0 max-lg:sticky max-lg:bottom-0 max-lg:z-20",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatComposer, {
						editingMessage,
						onCancelEdit: () => {
							setEditingMessage(null);
							setDraftText("");
						},
						draftText,
						setDraftText
					})
				})
			]
		})]
	});
};
export { IslamicGuidePage };
