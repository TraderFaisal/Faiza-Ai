import { c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { $ as ShieldCheck, A as UI_DESIGN_OPTIONS, Cn as Activity, F as Volume2, Gt as Flame, L as User, M as Wrench, Mt as LayoutTemplate, Ot as Mail, Q as Shield, S as SAVAGE_VOICE_PERSONALITIES, St as Mic, V as Trash2, X as SlidersVertical, Xt as Download, Yt as ExternalLink, c as GENIE_HOLOGRAM_IMAGE_SRC, dn as Check, hn as Brain, it as Search, j as X, kt as LogOut, lt as Plus, n as UltronSettingsPanel, q as Sparkles, st as RefreshCw, x as SAVAGE_ROAST_STYLES } from "./index-DypMjaRc.js";
import { t as KeyRound } from "./key-round-CczUnJHr.js";
import { B as SAVAGE_INTENSITY_LEVELS, Dt as getGmailConnectionInfo, K as normalizeSavageStyle, it as DeviceAutomationBridge, r as useFaiza, ut as FAIZA_THEME_COLORS, vt as faizaVoicePlayer, xt as apiClient, yt as VOICE_EMOTION_PRESETS } from "./FaizaContext-CnRDdlk4.js";
import { d as normalizeItachiResearchSettings, i as loadLocalItachiSettings, l as DEFAULT_ITACHI_RESEARCH_SETTINGS, n as CharacterAppearanceSettings, o as loadPrivateCharacterImage, s as saveLocalItachiSettings, t as researchClient } from "./researchClient-BcX1BTd0.js";
import { t as PermissionStatus } from "./PermissionStatus-C4UwZH87.js";
import { t as Save } from "./save-C6wZuhhA.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var PenLine = createLucideIcon("pen-line", [["path", {
	d: "M13 21h8",
	key: "1jsn5i"
}], ["path", {
	d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
	key: "1a8usu"
}]]);
// src/components/Avatar/FaizaHumanHologram.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var HUMAN_HOLOGRAM_IMAGE_SRC = GENIE_HOLOGRAM_IMAGE_SRC;
// src/components/Research/ItachiSettingsSection.tsx
var import_jsx_runtime = require_jsx_runtime();
var ItachiSettingsSection = ({ userKey, onOpenResearchHud }) => {
	const [settings, setSettings] = (0, import_react.useState)(() => loadLocalItachiSettings(userKey));
	const [characterImageUrl, setCharacterImageUrl] = (0, import_react.useState)(null);
	const settingsRef = (0, import_react.useRef)(settings);
	settingsRef.current = settings;
	(0, import_react.useEffect)(() => {
		let cancelled = false;
		setSettings(loadLocalItachiSettings(userKey));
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
		return () => {
			cancelled = true;
		};
	}, [userKey]);
	const handleChange = (0, import_react.useCallback)((patch) => {
		setSettings((prev) => normalizeItachiResearchSettings({
			...prev,
			...patch
		}));
	}, []);
	const handleSave = (0, import_react.useCallback)(async () => {
		const saved = saveLocalItachiSettings(settingsRef.current, userKey);
		setSettings(saved);
		try {
			await researchClient.saveSettings(saved);
		} catch {}
	}, [userKey]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
		className: "pt-4",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "rounded-xl border border-red-500/35 bg-[#090305] p-4 sm:p-5 space-y-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-mono text-[11px] uppercase tracking-[0.14em] text-red-400",
						children: "Itachi Research Appearance"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "mt-0.5 text-sm font-semibold text-red-50",
						children: "HUD Theme & Private Character Background"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-neutral-400 mt-0.5",
						children: "Customize your research window theme, transparent character image, positioning, and animation intensity."
					})
				] }), onOpenResearchHud && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onOpenResearchHud,
					className: "px-3 py-1.5 rounded-lg text-xs font-medium text-red-100 border border-red-500/40 bg-red-500/15 hover:bg-red-500/25 transition-colors whitespace-nowrap",
					children: "Open Research HUD"
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CharacterAppearanceSettings, {
				settings,
				userKey,
				characterImageUrl,
				onChange: handleChange,
				onSave: handleSave,
				onCharacterChanged: (url, fileName) => {
					setCharacterImageUrl(url);
					setSettings((prev) => saveLocalItachiSettings({
						...prev,
						hasCharacterImage: Boolean(url),
						characterFileName: fileName
					}, userKey));
				}
			})]
		})
	});
};
// src/components/Settings/FounderBrainTab.tsx
var MEMORY_CATEGORIES = [
	"PROJECT",
	"GOAL",
	"PREFERENCE",
	"STYLE",
	"KNOWLEDGE",
	"DECISION"
];
var FounderBrainTab = () => {
	const [profile, setProfile] = (0, import_react.useState)(null);
	const [memories, setMemories] = (0, import_react.useState)([]);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [savingProfile, setSavingProfile] = (0, import_react.useState)(false);
	const [savingMemory, setSavingMemory] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [notice, setNotice] = (0, import_react.useState)(null);
	const [categoryFilter, setCategoryFilter] = (0, import_react.useState)("ALL");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [newCategory, setNewCategory] = (0, import_react.useState)("PROJECT");
	const [newTitle, setNewTitle] = (0, import_react.useState)("");
	const [newContent, setNewContent] = (0, import_react.useState)("");
	const [newProjectKey, setNewProjectKey] = (0, import_react.useState)("");
	const [newApproved, setNewApproved] = (0, import_react.useState)(true);
	const [editingId, setEditingId] = (0, import_react.useState)(null);
	const [editCategory, setEditCategory] = (0, import_react.useState)("PROJECT");
	const [editTitle, setEditTitle] = (0, import_react.useState)("");
	const [editContent, setEditContent] = (0, import_react.useState)("");
	const [editProjectKey, setEditProjectKey] = (0, import_react.useState)("");
	const loadFounderBrain = (0, import_react.useCallback)(async () => {
		setLoading(true);
		setError(null);
		try {
			const res = await apiClient.getFounderBrain();
			setProfile(res.profile);
			setMemories(res.memories || []);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to load Founder Brain.");
		} finally {
			setLoading(false);
		}
	}, []);
	(0, import_react.useEffect)(() => {
		loadFounderBrain();
	}, [loadFounderBrain]);
	const handleSaveProfile = async (e) => {
		e.preventDefault();
		if (!profile) return;
		setSavingProfile(true);
		setError(null);
		setNotice(null);
		try {
			const res = await apiClient.updateFounderProfile({
				fullName: profile.fullName,
				roleTitle: profile.roleTitle,
				bio: profile.bio,
				primaryLanguage: profile.primaryLanguage,
				secondaryLanguage: profile.secondaryLanguage,
				workingStyle: profile.workingStyle,
				communicationPrefs: profile.communicationPrefs
			});
			setProfile(res.profile);
			setNotice("Founder profile updated and synced into FAIZA Brain.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to save founder profile.");
		} finally {
			setSavingProfile(false);
		}
	};
	const handleCreateMemory = async (e) => {
		e.preventDefault();
		if (!newTitle.trim() || !newContent.trim()) return;
		setSavingMemory(true);
		setError(null);
		setNotice(null);
		try {
			const res = await apiClient.createFounderMemory({
				category: newCategory,
				title: newTitle.trim(),
				content: newContent.trim(),
				projectKey: newProjectKey.trim() || null,
				approved: newApproved,
				isEnabled: true
			});
			setMemories((prev) => [res.memory, ...prev]);
			setNewTitle("");
			setNewContent("");
			setNewProjectKey("");
			setNotice("Founder memory stored.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to create founder memory.");
		} finally {
			setSavingMemory(false);
		}
	};
	const startEditMemory = (m) => {
		setEditingId(m.id);
		setEditCategory(m.category);
		setEditTitle(m.title);
		setEditContent(m.content);
		setEditProjectKey(m.projectKey || "");
	};
	const handleSaveEditMemory = async (id) => {
		if (!editTitle.trim() || !editContent.trim()) return;
		setSavingMemory(true);
		setError(null);
		try {
			const res = await apiClient.updateFounderMemory(id, {
				category: editCategory,
				title: editTitle.trim(),
				content: editContent.trim(),
				projectKey: editProjectKey.trim() || null
			});
			setMemories((prev) => prev.map((m) => m.id === id ? res.memory : m));
			setEditingId(null);
			setNotice("Founder memory updated.");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to update founder memory.");
		} finally {
			setSavingMemory(false);
		}
	};
	const handleToggleField = async (m, field, nextVal) => {
		try {
			const res = await apiClient.updateFounderMemory(m.id, { [field]: nextVal });
			setMemories((prev) => prev.map((item) => item.id === m.id ? res.memory : item));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to update memory flag.");
		}
	};
	const handleDeleteMemory = async (id) => {
		try {
			await apiClient.deleteFounderMemory(id);
			setMemories((prev) => prev.filter((m) => m.id !== id));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to delete memory.");
		}
	};
	const filteredMemories = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		return memories.filter((m) => {
			if (categoryFilter !== "ALL" && m.category !== categoryFilter) return false;
			if (!q) return true;
			return m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q) || (m.projectKey || "").toLowerCase().includes(q);
		});
	}, [
		memories,
		categoryFilter,
		searchQuery
	]);
	if (loading) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "py-10 text-center text-xs font-mono text-[#77DDF7]",
		children: "LOADING PRIVATE FOUNDER INTELLIGENCE BRAIN..."
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Brain, { className: "w-4 h-4 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Founder Identity & Personal Intelligence Brain" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5",
					children: [
						"Strictly scoped to the verified creator account (",
						profile?.ownerEmail || "faisal.sokal55@gmail.com",
						"). Never exposed to other users."
					]
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => void loadFounderBrain(),
					className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-[#77DDF7]/40 text-[#77DDF7] hover:bg-[#77DDF7]/10",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Refresh" })]
				})]
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300",
				children: error
			}),
			notice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "p-3 rounded-lg bg-[#77DDF7]/10 border border-[#77DDF7]/35 text-xs text-[#77DDF7] flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: notice }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setNotice(null),
					className: "underline",
					children: "Dismiss"
				})]
			}),
			profile && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: (e) => void handleSaveProfile(e),
				className: "p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-xs font-mono uppercase tracking-wider text-[#B78CFF] flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Founder Profile" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-mono text-[11px] text-slate-400 dark:text-[#8E9BB2]",
							children: profile.ownerEmail
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
									children: "Full Name"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: profile.fullName,
									onChange: (e) => setProfile({
										...profile,
										fullName: e.target.value
									}),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
									children: "Role / Title"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: profile.roleTitle,
									onChange: (e) => setProfile({
										...profile,
										roleTitle: e.target.value
									}),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
									children: "Primary Language"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: profile.primaryLanguage,
									onChange: (e) => setProfile({
										...profile,
										primaryLanguage: e.target.value
									}),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
									children: "Secondary Language"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: profile.secondaryLanguage,
									onChange: (e) => setProfile({
										...profile,
										secondaryLanguage: e.target.value
									}),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
							children: "Founder Bio & Vision"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							rows: 2,
							value: profile.bio,
							onChange: (e) => setProfile({
								...profile,
								bio: e.target.value
							}),
							className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
								children: "Working Style"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								rows: 2,
								value: profile.workingStyle,
								onChange: (e) => setProfile({
									...profile,
									workingStyle: e.target.value
								}),
								className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
								children: "Communication Preferences"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								rows: 2,
								value: profile.communicationPrefs,
								onChange: (e) => setProfile({
									...profile,
									communicationPrefs: e.target.value
								}),
								className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex justify-end",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							disabled: savingProfile,
							className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingProfile ? "Saving..." : "Save Founder Profile" })]
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: (e) => void handleCreateMemory(e),
				className: "p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-mono uppercase tracking-wider text-[#77DDF7]",
						children: "Add Founder Knowledge / Project / Decision"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-2.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: newCategory,
								onChange: (e) => setNewCategory(e.target.value),
								className: "px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10",
								children: MEMORY_CATEGORIES.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: cat,
									children: cat
								}, cat))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: newTitle,
								onChange: (e) => setNewTitle(e.target.value),
								placeholder: "Title (e.g., FAIZA Android APK)",
								required: true,
								className: "px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: newProjectKey,
								onChange: (e) => setNewProjectKey(e.target.value),
								placeholder: "Project key (optional, e.g., faiza-v3)",
								className: "px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
						rows: 2,
						value: newContent,
						onChange: (e) => setNewContent(e.target.value),
						placeholder: "Details FAIZA should keep in founder context...",
						required: true,
						className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#A2A8BC] cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: newApproved,
								onChange: (e) => setNewApproved(e.target.checked),
								className: "accent-[#77DDF7]"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Approved for immediate AI prompt injection" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							disabled: savingMemory || !newTitle.trim() || !newContent.trim(),
							className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#B78CFF]/45 text-[#EAF0FA] hover:border-[#77DDF7] disabled:opacity-50",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Add Memory" })]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-1",
						children: ["ALL", ...MEMORY_CATEGORIES].map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setCategoryFilter(cat),
							className: `px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${categoryFilter === cat ? "bg-[#B78CFF]/20 border-[#B78CFF]/50 text-[#EAF0FA]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]"}`,
							children: cat
						}, cat))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative sm:w-64",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9BB2]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: searchQuery,
							onChange: (e) => setSearchQuery(e.target.value),
							placeholder: "Search founder memories...",
							className: "w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
						})]
					})]
				}), filteredMemories.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-[#8E9BB2] py-4 text-center",
					children: "No founder memories match the current filter."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-2.5",
					children: filteredMemories.map((m) => {
						const isEditing = editingId === m.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-2.5",
							children: isEditing ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-3 gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
												value: editCategory,
												onChange: (e) => setEditCategory(e.target.value),
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10",
												children: MEMORY_CATEGORIES.map((cat) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: cat,
													children: cat
												}, cat))
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: editTitle,
												onChange: (e) => setEditTitle(e.target.value),
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: editProjectKey,
												onChange: (e) => setEditProjectKey(e.target.value),
												placeholder: "Project key",
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										rows: 2,
										value: editContent,
										onChange: (e) => setEditContent(e.target.value),
										className: "w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-end gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setEditingId(null),
											className: "inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-slate-400 hover:text-white",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Cancel" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: savingMemory,
											onClick: () => void handleSaveEditMemory(m.id),
											className: "inline-flex items-center gap-1 px-3 py-1 rounded bg-[#77DDF7] text-[#070911] font-semibold text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save" })]
										})]
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-start justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-0.5 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "px-2 py-0.5 rounded font-mono text-[10px] bg-[#B78CFF]/15 text-[#B78CFF] border border-[#B78CFF]/30",
												children: m.category
											}),
											m.projectKey && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "px-2 py-0.5 rounded font-mono text-[10px] bg-[#77DDF7]/10 text-[#77DDF7]",
												children: ["#", m.projectKey]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]",
												children: m.title
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-600 dark:text-[#A2A8BC] whitespace-pre-wrap",
										children: m.content
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => startEditMemory(m),
										"aria-label": "Edit founder memory",
										className: "p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-[#77DDF7]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PenLine, { className: "w-3.5 h-3.5" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void handleDeleteMemory(m.id),
										"aria-label": "Delete founder memory",
										className: "p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
									})]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-white/5 text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "inline-flex items-center gap-1.5 cursor-pointer text-slate-500 dark:text-[#8E9BB2]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: m.approved,
											onChange: (e) => void handleToggleField(m, "approved", e.target.checked),
											className: "accent-emerald-400"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Approved" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "inline-flex items-center gap-1.5 cursor-pointer text-slate-500 dark:text-[#8E9BB2]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: m.isEnabled,
											onChange: (e) => void handleToggleField(m, "isEnabled", e.target.checked),
											className: "accent-[#77DDF7]"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Enabled in AI Brain" })]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono text-[10px] text-slate-400 dark:text-[#8E9BB2]",
									children: ["Source: ", m.source]
								})]
							})] })
						}, m.id);
					})
				})]
			})
		]
	});
};
// src/pages/Settings/SettingsPage.tsx
var TABS = [
	{
		id: "GENERAL",
		label: "General"
	},
	{
		id: "COMPANION",
		label: "Companion"
	},
	{
		id: "AI_MODEL",
		label: "AI Model"
	},
	{
		id: "VOICE",
		label: "Voice"
	},
	{
		id: "APPEARANCE",
		label: "Appearance"
	},
	{
		id: "PRIVACY",
		label: "Privacy"
	},
	{
		id: "ACCOUNT",
		label: "Account"
	},
	{
		id: "SYSTEM",
		label: "System Status"
	}
];
var VOICE_OPTIONS = [
	{
		id: "Kore",
		label: "Kore — Soft & Warm Feminine (Default)"
	},
	{
		id: "Zephyr",
		label: "Zephyr — Bright & Gentle"
	},
	{
		id: "Puck",
		label: "Puck — Playful & Expressive"
	},
	{
		id: "Charon",
		label: "Charon — Calm & Grounded"
	},
	{
		id: "Fenrir",
		label: "Fenrir — Deep & Clear"
	}
];
var SettingsPage = () => {
	const { firebaseUser, preferences, updatePreferences, userProfile, logout, health, refreshHealth, speakText, stopSpeaking, isSpeaking, setActivePage, selectConversation, avatarMode, setAvatarMode, ultronSettings, updateUltronSettings, resetUltronSettings, ultronFullscreenOpen, setUltronFullscreenOpen, requestedSettingsTab, setRequestedSettingsTab, gmailConnected, gmailModifyGranted, connectGmail, disconnectGmail, openGmailHub, isSavageModeActive, activateSavageMode, deactivateSavageMode, savageAdminConfig, clearSavageComedyMemory } = useFaiza();
	const isAdminUser = Boolean(userProfile?.isAdmin || firebaseUser?.email?.toLowerCase() === "faisal.sokal55@gmail.com");
	const isVerifiedFounder = userProfile?.email?.toLowerCase() === "faisal.sokal55@gmail.com" && Boolean(userProfile?.isAdmin);
	const visibleTabs = isVerifiedFounder ? [...TABS, {
		id: "FOUNDER",
		label: "Founder Brain"
	}] : TABS;
	const [tab, setTab] = (0, import_react.useState)("GENERAL");
	const [micPermission, setMicPermission] = (0, import_react.useState)("Checking...");
	const [confirmClearHistory, setConfirmClearHistory] = (0, import_react.useState)(false);
	const [statusNotice, setStatusNotice] = (0, import_react.useState)(null);
	const [marketStatusDiag, setMarketStatusDiag] = (0, import_react.useState)(null);
	const [subsystems, setSubsystems] = (0, import_react.useState)([]);
	const [diagCheckedAt, setDiagCheckedAt] = (0, import_react.useState)(null);
	const [diagLoading, setDiagLoading] = (0, import_react.useState)(false);
	const [activeVoiceSample, setActiveVoiceSample] = (0, import_react.useState)(null);
	const loadMarketDiag = (0, import_react.useCallback)(async () => {
		try {
			const res = await apiClient.getMarketDataStatus(false);
			setMarketStatusDiag(res.status);
		} catch {
			setMarketStatusDiag(null);
		}
	}, []);
	const runFullDiagnostics = (0, import_react.useCallback)(async () => {
		setDiagLoading(true);
		try {
			const isNative = DeviceAutomationBridge.isNativeAndroid();
			const online = typeof navigator !== "undefined" ? navigator.onLine : true;
			let micState = "unknown";
			try {
				if (typeof navigator !== "undefined" && navigator.permissions?.query) micState = (await navigator.permissions.query({ name: "microphone" })).state;
			} catch {
				micState = "unknown";
			}
			const [nativeDiag, imeStatus, serverDiag] = await Promise.all([
				isNative ? DeviceAutomationBridge.getNativeDiagnostics() : Promise.resolve(null),
				isNative ? DeviceAutomationBridge.getKeyboardImeStatus() : Promise.resolve(null),
				apiClient.getServerDiagnostics().catch(() => null)
			]);
			const gmailInfo = getGmailConnectionInfo();
			const speechRecOk = isNative ? Boolean(nativeDiag?.speechRecognizerAvailable) : typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
			const ttsOk = isNative ? Boolean(nativeDiag?.ttsReady) : typeof window !== "undefined" && ("speechSynthesis" in window || Boolean(window.AudioContext));
			const screenCapBrowser = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);
			const webNotifPerm = typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default";
			const reports = [
				{
					id: "microphone",
					label: "1. Microphone",
					status: (isNative ? nativeDiag?.microphone : micState === "granted") ? "Connected" : micState === "denied" ? "Error" : "Permission required",
					detail: isNative ? nativeDiag?.microphone ? "Android RECORD_AUDIO granted" : "Android microphone permission needed" : `Browser permission: ${micState}`,
					fixActionLabel: (isNative ? !nativeDiag?.microphone : micState !== "granted") ? "Grant Mic" : void 0,
					fixActionKey: "fix_mic"
				},
				{
					id: "overlay",
					label: "2. Overlay Permission",
					status: !isNative ? "Not supported" : nativeDiag?.overlay ? "Connected" : "Permission required",
					detail: !isNative ? "Android SYSTEM_ALERT_WINDOW applies only in Android APK" : nativeDiag?.overlay ? "Floating overlay permitted" : "Display over other apps permission required",
					fixActionLabel: isNative && !nativeDiag?.overlay ? "Grant Overlay" : void 0,
					fixActionKey: "fix_overlay"
				},
				{
					id: "foreground_service",
					label: "3. Foreground Service",
					status: !isNative ? "Not supported" : nativeDiag?.backgroundVoiceActive || nativeDiag?.floatingOrbActive ? "Connected" : "Disconnected",
					detail: !isNative ? "Native Android foreground assistant service (APK only)" : nativeDiag?.floatingOrbActive ? "Floating Companion service active" : nativeDiag?.backgroundVoiceActive ? "Background Voice service active" : "Foreground assistant service idle",
					fixActionLabel: isNative && !nativeDiag?.floatingOrbActive && !nativeDiag?.backgroundVoiceActive ? "Open Mobile Control" : void 0,
					fixActionKey: "open_mobile_control"
				},
				{
					id: "speech_recognition",
					label: "4. Speech Recognition",
					status: speechRecOk ? "Connected" : isNative ? "Error" : "Not supported",
					detail: isNative ? nativeDiag?.speechRecognizerAvailable ? "Android SpeechRecognizer available" : "No speech recognition service found" : speechRecOk ? "Web Speech API / Audio recorder ready" : "Web Speech API unsupported in this browser (server transcription still available)"
				},
				{
					id: "tts",
					label: "5. Text-to-Speech",
					status: ttsOk ? "Connected" : "Error",
					detail: isNative ? nativeDiag?.ttsReady ? "Android TTS + Gemini PCM voice ready" : "Android TTS initializing" : "Gemini streaming PCM + Web Speech fallback ready"
				},
				{
					id: "gemini_api",
					label: "6. Gemini API",
					status: serverDiag ? serverDiag.geminiApi.status : online ? "Error" : "Disconnected",
					detail: serverDiag ? serverDiag.geminiApi.detail : online ? "Could not reach /api/diagnostics" : "Offline",
					fixActionLabel: serverDiag?.geminiApi.status !== "Connected" ? "Check Keys" : void 0,
					fixActionKey: "open_userpanel"
				},
				{
					id: "internet",
					label: "7. Internet Connection",
					status: !online ? "Disconnected" : serverDiag ? "Connected" : "Error",
					detail: !online ? "Device offline" : serverDiag ? "Online · Backend API reachable" : "Browser online but backend health probe failed"
				},
				{
					id: "gmail_oauth",
					label: "8. Gmail OAuth",
					status: gmailInfo.connected ? "Connected" : "Disconnected",
					detail: gmailInfo.connected ? `Active session token (${gmailInfo.hasModifyScope ? "Read + Compose + Send + Modify" : "Baseline: Read + Compose + Send"})` : "Not connected — connect in Gmail Hub when needed",
					fixActionLabel: !gmailInfo.connected ? "Connect Gmail" : "Open Gmail",
					fixActionKey: !gmailInfo.connected ? "connect_gmail" : "open_gmail"
				},
				{
					id: "gmail_api",
					label: "9. Gmail API",
					status: serverDiag ? serverDiag.gmailApi.status : "Disconnected",
					detail: serverDiag ? serverDiag.gmailApi.detail : "Waiting for Gmail probe",
					fixActionLabel: serverDiag?.gmailApi.status !== "Connected" ? "Reconnect Gmail" : void 0,
					fixActionKey: "connect_gmail"
				},
				{
					id: "faiza_keyboard",
					label: "10. FAIZA Keyboard",
					status: !isNative ? "Not supported" : imeStatus?.selectedAsDefault ? "Connected" : imeStatus?.installed ? "Permission required" : "Error",
					detail: !isNative ? "Android InputMethodService applies only in Android APK" : imeStatus?.selectedAsDefault ? "FAIZA Keyboard active as default IME" : imeStatus?.enabled ? "Enabled — switch active keyboard to FAIZA Keyboard" : "Bundled — enable in Android Keyboard settings",
					fixActionLabel: isNative && !imeStatus?.selectedAsDefault ? "Setup Keyboard" : void 0,
					fixActionKey: "fix_keyboard"
				},
				{
					id: "screen_capture",
					label: "11. Screen Capture",
					status: isNative ? nativeDiag?.screenCapture ? "Connected" : "Permission required" : screenCapBrowser ? "Connected" : "Not supported",
					detail: isNative ? nativeDiag?.screenCapture ? "MediaProjection active" : "Start Screen Vision capture when needed" : screenCapBrowser ? "DisplayMedia screen capture supported" : "Screen capture unavailable in this browser view",
					fixActionLabel: "Open Vision",
					fixActionKey: "open_vision"
				},
				{
					id: "memory_service",
					label: "12. Memory Service",
					status: !preferences.memoryEnabled ? "Disconnected" : serverDiag ? serverDiag.memoryService.status : "Error",
					detail: !preferences.memoryEnabled ? "Paused by user preference" : serverDiag ? serverDiag.memoryService.detail : "Database unreachable",
					fixActionLabel: "Open Memory",
					fixActionKey: "open_memory"
				},
				{
					id: "notification_service",
					label: "13. Notification Service",
					status: isNative ? nativeDiag?.notifications ? "Connected" : "Permission required" : webNotifPerm === "granted" ? "Connected" : webNotifPerm === "denied" ? "Error" : "Permission required",
					detail: isNative ? `${nativeDiag?.notifications ? "POST_NOTIFICATIONS granted" : "Notification permission required"} · ${nativeDiag?.exactAlarmsPermitted ? "Exact alarms allowed" : "Inexact alarm fallback"}` : `Browser notification permission: ${webNotifPerm} · ${serverDiag?.notificationService.detail || ""}`,
					fixActionLabel: (isNative ? !nativeDiag?.notifications : webNotifPerm === "default") ? "Grant Notifications" : void 0,
					fixActionKey: "fix_notifications"
				},
				{
					id: "automation_service",
					label: "14. Automation Service",
					status: !isNative ? "Not supported" : nativeDiag?.accessibilityConnected ? "Connected" : "Permission required",
					detail: !isNative ? "Android AccessibilityService applies only in Android APK" : nativeDiag?.accessibilityConnected ? "Accessibility automation service connected" : "Enable FAIZA Accessibility Service in Android Settings",
					fixActionLabel: isNative && !nativeDiag?.accessibilityConnected ? "Enable Service" : void 0,
					fixActionKey: "fix_accessibility"
				}
			];
			setSubsystems(reports);
			setDiagCheckedAt(serverDiag?.checkedAt || (/* @__PURE__ */ new Date()).toISOString());
		} finally {
			setDiagLoading(false);
		}
	}, [preferences.memoryEnabled]);
	(0, import_react.useEffect)(() => {
		if (tab === "SYSTEM") {
			loadMarketDiag();
			runFullDiagnostics();
		}
	}, [
		tab,
		loadMarketDiag,
		runFullDiagnostics
	]);
	(0, import_react.useEffect)(() => {
		if (requestedSettingsTab && ([
			"GENERAL",
			"COMPANION",
			"AI_MODEL",
			"VOICE",
			"APPEARANCE",
			"PRIVACY",
			"ACCOUNT",
			"SYSTEM"
		].includes(requestedSettingsTab) || requestedSettingsTab === "FOUNDER" && isVerifiedFounder)) {
			setTab(requestedSettingsTab);
			setRequestedSettingsTab(null);
		}
	}, [
		requestedSettingsTab,
		setRequestedSettingsTab,
		isVerifiedFounder
	]);
	(0, import_react.useEffect)(() => {
		if (navigator.permissions?.query) navigator.permissions.query({ name: "microphone" }).then((res) => {
			setMicPermission(res.state.toUpperCase());
			res.onchange = () => setMicPermission(res.state.toUpperCase());
		}).catch(() => setMicPermission("PROMPT"));
		else setMicPermission("BROWSER CONTROLLED");
	}, []);
	const requestMicPermission = async () => {
		try {
			(await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop());
			setMicPermission("GRANTED");
		} catch {
			setMicPermission("DENIED");
		}
	};
	const handleExportAll = async () => {
		const data = await apiClient.exportAllData();
		const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `faiza-export-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
		a.click();
		URL.revokeObjectURL(url);
		setStatusNotice("Your data archive has been downloaded.");
	};
	const handleClearHistory = async () => {
		await apiClient.clearChatHistory();
		await selectConversation(null);
		setConfirmClearHistory(false);
		setStatusNotice("All conversation history cleared.");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 min-h-0 faiza-mobile-scroll bg-white dark:bg-[#070911] p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-4xl mx-auto space-y-6",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "border-b border-slate-200 dark:border-white/10 pb-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]",
						children: "Settings"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]",
						children: "Configure FAIZA’s intelligence model, voice synthesis, interface theme, and privacy."
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center gap-1.5 overflow-x-auto pb-1",
					children: visibleTabs.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setTab(t.id),
						className: `px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${tab === t.id ? "bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40" : "text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent"}`,
						children: t.label
					}, t.id))
				}),
				statusNotice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-lg bg-[#77DDF7]/10 border border-[#77DDF7]/30 text-xs text-[#77DDF7] flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusNotice }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setStatusNotice(null),
						className: "underline",
						children: "Dismiss"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-5 sm:p-6 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-6",
					children: [
						tab === "GENERAL" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: "Conversation Language"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: preferences.language,
											onChange: (e) => void updatePreferences({ language: e.target.value }),
											className: "w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Auto",
													children: "Auto (English / Bangla / Banglish)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "English",
													children: "English"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Bangla",
													children: "Bengali (বাংলা)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Banglish",
													children: "Banglish"
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: "Default Startup View"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: preferences.defaultPage,
											onChange: (e) => void updatePreferences({ defaultPage: e.target.value }),
											className: "w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "hud",
													children: "Assistant HUD"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "companion",
													children: "Companion Mode"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "savage",
													children: "Savage Mode"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "nokia-games",
													children: "Nokia Retro Arcade"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "islamic",
													children: "Islamic Guide"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "business",
													children: "Business Brain"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "tools",
													children: "Smart Tools Center"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "userpanel",
													children: "User Panel"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "designlab",
													children: "UI Design Lab"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "tasks",
													children: "Task Center"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "memory",
													children: "Memory Center"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "personality",
													children: "Personality Studio"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "settings",
													children: "Settings"
												})
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-xs font-semibold text-slate-700 dark:text-[#EAF0FA]",
										children: "Interaction & Notifications"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "flex items-center justify-between gap-2 p-3 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-medium text-slate-800 dark:text-[#EAF0FA]",
													children: "Haptic Feedback"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
													children: "Gentle touch vibration"
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: preferences.hapticFeedback !== false,
													onChange: (e) => void updatePreferences({ hapticFeedback: e.target.checked }),
													className: "accent-[#77DDF7]"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "flex items-center justify-between gap-2 p-3 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-medium text-slate-800 dark:text-[#EAF0FA]",
													children: "In-App Notifications"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
													children: "Alerts & announcements"
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: preferences.notificationsEnabled !== false,
													onChange: (e) => void updatePreferences({ notificationsEnabled: e.target.checked }),
													className: "accent-[#77DDF7]"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "flex items-center justify-between gap-2 p-3 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-medium text-slate-800 dark:text-[#EAF0FA]",
													children: "Reduced Motion"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
													children: "Minimize UI animations"
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: Boolean(preferences.reducedMotion),
													onChange: (e) => void updatePreferences({ reducedMotion: e.target.checked }),
													className: "accent-[#B78CFF]"
												})]
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-xs font-semibold text-slate-700 dark:text-[#EAF0FA]",
										children: "Quick Shortcuts"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono",
											children: "Enter · Send message"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono",
											children: "Shift + Enter · New line"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setActivePage("companion"),
											className: "min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-[#67DFFF]/40 text-[#67DFFF] hover:border-[#67DFFF]",
											children: "Open Companion Mode"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setActivePage("savage"),
											className: "min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-fuchsia-400/45 text-fuchsia-300 hover:border-rose-400",
											children: "Open Savage Mode"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setActivePage("personality"),
											className: "min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]/50",
											children: "Open Personality Studio"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setActivePage("memory"),
											className: "min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/50",
											children: "Open Memory Center"
										})
									]
								})
							]
						}),
						tab === "COMPANION" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Companion Personality Mode"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Choose how FAIZA relates to you inside Companion conversations."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActivePage("companion"),
										className: "min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium bg-[#101421] text-[#67DFFF] border border-[#67DFFF]/45 shrink-0",
										children: "Open Companion Mode"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-2 sm:grid-cols-4 gap-2",
									children: [
										"friendly",
										"calm",
										"cheerful",
										"caring",
										"funny",
										"intelligent",
										"motivational",
										"custom"
									].map((p) => {
										const selected = (preferences.companionPersonality || "friendly") === p;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ companionPersonality: p }),
											className: `min-h-[44px] px-3 py-2 rounded-lg border text-xs font-medium capitalize transition-colors ${selected ? "bg-[#101421] text-[#67DFFF] border-[#67DFFF]/60" : "bg-white dark:bg-[#070810] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#A2A8BC]"}`,
											children: p
										}, p);
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "Custom Companion Prompt / Style Note"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										rows: 3,
										value: preferences.companionCustomPrompt || "",
										onChange: (e) => void updatePreferences({ companionCustomPrompt: e.target.value }),
										placeholder: "Optional custom instructions for Companion Mode...",
										className: "w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#070810] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#F4F6FF]"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Companion Personal Memory"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Let FAIZA recall saved goals, interests, and context in Companion chats."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void updatePreferences({ companionMemoryEnabled: !(preferences.companionMemoryEnabled !== false) }),
										className: `min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${preferences.companionMemoryEnabled !== false ? "bg-[#67DFFF]/15 text-[#67DFFF] border-[#67DFFF]/40" : "bg-slate-200 dark:bg-[#101421] text-slate-500 border-transparent"}`,
										children: preferences.companionMemoryEnabled !== false ? "Enabled" : "Paused"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-5 border-t border-fuchsia-500/25 space-y-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-start gap-2.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "w-9 h-9 rounded-xl border border-fuchsia-500/40 bg-[#090412] overflow-hidden flex items-center justify-center shrink-0",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
														src: "/assets/aistudio/file_00000000d9308211895ec693cace9462_f54ad738.webp",
														alt: "Savage Mode FAIZA",
														onError: (e) => {
															e.currentTarget.src = "/assets/faiza-savage-character.webp";
														},
														className: "w-full h-full object-contain"
													})
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-4 h-4 text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
														className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]",
														children: "Savage Mode Settings"
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
													children: "Customize FAIZA's smart roast intensity, comedy style, animations, expressions, and voice persona."
												})] })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setActivePage("savage"),
												className: "min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-fuchsia-600/80 to-rose-600/80 text-white border border-fuchsia-400/50 hover:from-fuchsia-500 hover:to-rose-500 shrink-0",
												children: "Open Savage Studio"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5",
											children: [
												{
													label: "Savage Personality",
													desc: "Enable Savage 2.0 persona, avatar & prompts",
													active: preferences.savageModeEnabled !== false,
													onToggle: () => {
														const nextEnabled = !(preferences.savageModeEnabled !== false);
														updatePreferences({ savageModeEnabled: nextEnabled });
														if (!nextEnabled && isSavageModeActive) deactivateSavageMode();
													}
												},
												{
													label: "Emotion Animation",
													desc: "Floating, embers, tear & glow transforms",
													active: preferences.savageAnimationEnabled !== false,
													onToggle: () => void updatePreferences({ savageAnimationEnabled: !(preferences.savageAnimationEnabled !== false) })
												},
												{
													label: "Auto Emotion Detection",
													desc: "Sync 5 emotions & expressions with AI reply",
													active: preferences.savageAutoExpression !== false,
													onToggle: () => void updatePreferences({ savageAutoExpression: !(preferences.savageAutoExpression !== false) })
												},
												{
													label: "Profanity",
													desc: "Optional mild playful slang in roasts (safe)",
													active: preferences.savageProfanityEnabled === true,
													onToggle: () => void updatePreferences({ savageProfanityEnabled: !(preferences.savageProfanityEnabled === true) })
												},
												{
													label: "Savage Comedy Memory",
													desc: "Use inside jokes & context in roasts",
													active: preferences.savageComedyMemory !== false,
													onToggle: () => void updatePreferences({ savageComedyMemory: !(preferences.savageComedyMemory !== false) })
												}
											].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: item.onToggle,
												className: `p-3 rounded-xl border text-left transition-colors ${item.active ? "bg-[#12071F] border-fuchsia-400/55 text-[#F6ECFF]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-semibold",
														children: item.label
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: `text-[10px] font-mono ${item.active ? "text-rose-300" : "text-slate-400"}`,
														children: item.active ? "ON" : "OFF"
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] opacity-75 mt-1",
													children: item.desc
												})]
											}, item.label))
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
													children: "Savage Intensity (Playful / Medium / Extreme)"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/30 bg-[#0D0618] p-0.5",
													children: [
														{
															tier: "Playful",
															level: 2
														},
														{
															tier: "Medium",
															level: 4
														},
														{
															tier: "Extreme",
															level: 5
														}
													].map((opt) => {
														const currentLvl = preferences.savageIntensity ?? savageAdminConfig.defaultIntensity ?? 4;
														const activeTier = opt.tier === "Playful" && currentLvl <= 2 || opt.tier === "Medium" && currentLvl >= 3 && currentLvl <= 4 || opt.tier === "Extreme" && currentLvl >= 5;
														return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => void updatePreferences({ savageIntensity: opt.level }),
															className: `px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors ${activeTier ? "bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white" : "text-slate-300 hover:text-white"}`,
															children: opt.tier
														}, opt.tier);
													})
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "grid grid-cols-2 sm:grid-cols-5 gap-2",
												children: SAVAGE_INTENSITY_LEVELS.map((lvl) => {
													const active = (preferences.savageIntensity ?? savageAdminConfig.defaultIntensity ?? 4) === lvl.level;
													return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => void updatePreferences({ savageIntensity: lvl.level }),
														className: `min-h-[44px] px-2.5 py-2 rounded-lg border text-left transition-colors ${active ? "bg-gradient-to-r from-fuchsia-600/35 to-rose-600/35 border-fuchsia-400 text-white" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#A2A8BC]"}`,
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "font-mono text-[10px] text-rose-300",
															children: ["Level ", lvl.level]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-xs font-semibold truncate",
															children: lvl.label
														})]
													}, lvl.level);
												})
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
													children: "Default Roast Style (15 Styles + Auto)"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
													value: normalizeSavageStyle(preferences.savageStyle || "Auto"),
													onChange: (e) => void updatePreferences({ savageStyle: e.target.value }),
													className: "w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
													children: SAVAGE_ROAST_STYLES.filter((st) => st.id === "Auto" || savageAdminConfig.availableStyles.length === 0 || savageAdminConfig.availableStyles.includes(st.id)).map((st) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
														value: st.id,
														children: [
															st.label,
															" — ",
															st.hint
														]
													}, st.id))
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
													children: "Savage Voice Personality"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
													value: preferences.savageVoicePersonality || savageAdminConfig.defaultVoicePersonality || "Savage Queen",
													onChange: (e) => void updatePreferences({ savageVoicePersonality: e.target.value }),
													className: "w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
													children: SAVAGE_VOICE_PERSONALITIES.map((vp) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
														value: vp.id,
														children: [
															vp.label,
															" — ",
															vp.tagline
														]
													}, vp.id))
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2 pt-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
												children: [
													"Quick Mood Status:",
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: isSavageModeActive ? "text-rose-400" : "text-slate-400",
														children: isSavageModeActive ? "SAVAGE MODE ACTIVE" : "STANDBY"
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => {
														clearSavageComedyMemory().then((res) => setStatusNotice(res.count > 0 ? `Cleared ${res.count} Savage comedy memory items.` : "No comedy callback memories stored yet.")).catch((err) => setStatusNotice(err instanceof Error ? err.message : "Unable to clear comedy memory."));
													},
													className: "min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 inline-flex items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Clear Comedy Memory" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: preferences.savageModeEnabled === false || !savageAdminConfig.enabled,
													onClick: () => {
														if (isSavageModeActive) deactivateSavageMode();
														else activateSavageMode({ switchAvatar: true });
													},
													className: "min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-40",
													children: isSavageModeActive ? "Deactivate Savage Mode" : "Activate Savage Mode Now"
												})]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-5 border-t border-slate-200 dark:border-white/10 space-y-5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersVertical, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
												className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]",
												children: "Companion Control Center"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex justify-between text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-medium",
														children: "Overlay Idle Sleep Timeout"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-mono text-[#77DDF7]",
														children: [preferences.sleepTimeoutSec ?? 45, "s"]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "range",
													min: 15,
													max: 300,
													step: 5,
													value: preferences.sleepTimeoutSec ?? 45,
													onChange: (e) => void updatePreferences({ sleepTimeoutSec: Number(e.target.value) }),
													className: "w-full accent-[#77DDF7]"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
													children: "Floating Companion Edge"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "grid grid-cols-2 gap-2",
													children: ["left", "right"].map((side) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => void updatePreferences({ floatingSide: side }),
														className: `py-2 rounded-lg text-xs font-medium capitalize border ${(preferences.floatingSide || "right") === side ? "bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/50" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500"}`,
														children: [side, " Edge"]
													}, side))
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3",
											children: [
												{
													label: "Touch to Wake",
													desc: "Tap sleeping avatar to wake",
													active: preferences.wakeTouchEnabled !== false,
													onToggle: () => void updatePreferences({ wakeTouchEnabled: !(preferences.wakeTouchEnabled !== false) })
												},
												{
													label: "Voice Wake",
													desc: "Wake overlay on voice trigger",
													active: preferences.wakeVoiceEnabled !== false,
													onToggle: () => void updatePreferences({ wakeVoiceEnabled: !(preferences.wakeVoiceEnabled !== false) })
												},
												{
													label: "Compact Overlay",
													desc: "Minimal orb footprint",
													active: Boolean(preferences.floatingCompactMode),
													onToggle: () => void updatePreferences({ floatingCompactMode: !preferences.floatingCompactMode })
												},
												{
													label: "Focus Mode",
													desc: "Mute proactive nudges",
													active: Boolean(preferences.focusMode),
													onToggle: () => void updatePreferences({ focusMode: !preferences.focusMode })
												},
												{
													label: "Emotion Engine",
													desc: "Dynamic tone & facial expressions",
													active: preferences.emotionEngineEnabled !== false,
													onToggle: () => void updatePreferences({ emotionEngineEnabled: !(preferences.emotionEngineEnabled !== false) })
												}
											].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: item.onToggle,
												className: `p-3 rounded-xl border text-left transition-colors ${item.active ? "bg-[#17112A] border-[#77DDF7]/50 text-[#EAF0FA]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-semibold",
														children: item.label
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: `text-[10px] font-mono ${item.active ? "text-[#77DDF7]" : "text-slate-400"}`,
														children: item.active ? "ON" : "OFF"
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] opacity-75 mt-1",
													children: item.desc
												})]
											}, item.label))
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-xs font-medium",
														children: "Proactive Frequency"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
														value: preferences.proactiveFrequency || "Balanced",
														onChange: (e) => void updatePreferences({ proactiveFrequency: e.target.value }),
														className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																value: "Low",
																children: "Low (Gentle)"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																value: "Balanced",
																children: "Balanced"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
																value: "High",
																children: "High (Frequent)"
															})
														]
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-xs font-medium",
														children: "Quiet Hours Start"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "time",
														value: preferences.proactiveQuietStart || "23:00",
														onChange: (e) => void updatePreferences({ proactiveQuietStart: e.target.value }),
														className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "space-y-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
														className: "block text-xs font-medium",
														children: "Quiet Hours End"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "time",
														value: preferences.proactiveQuietEnd || "07:00",
														onChange: (e) => void updatePreferences({ proactiveQuietEnd: e.target.value }),
														className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
													})]
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-medium",
												children: "Battery & Animation Performance Mode"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "grid grid-cols-3 gap-2",
												children: [
													"Auto",
													"Performance",
													"Saver"
												].map((bm) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void updatePreferences({ batteryOptimizationMode: bm }),
													className: `py-2 rounded-lg text-xs font-medium border transition-colors ${(preferences.batteryOptimizationMode || "Auto") === bm ? "bg-[#B78CFF] text-[#070911] border-[#B78CFF]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
													children: bm === "Saver" ? "Battery Saver" : bm
												}, bm))
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-5 border-t border-slate-200 dark:border-white/10 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "10-State Emotional Voice Studio" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Preview FAIZA’s expressive tone presets in Bengali or English."
										})] }), isSpeaking && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												stopSpeaking();
												setActiveVoiceSample(null);
											},
											className: "px-3 py-1.5 rounded-lg text-xs bg-rose-500/20 text-rose-300 border border-rose-500/35",
											children: "Stop Playback"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
										children: Object.values(VOICE_EMOTION_PRESETS).map((vp) => {
											const playing = activeVoiceSample === vp.preset && isSpeaking;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `p-3 rounded-xl border space-y-2 ${playing ? "border-[#77DDF7] bg-[#17112A]" : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]"}`,
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]",
															children: vp.label
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono text-[10px] text-[#77DDF7]",
															children: [
																vp.speedFactor.toFixed(2),
																"x · p",
																vp.pitchFactor.toFixed(2)
															]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] line-clamp-1",
														children: vp.styleHint
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => {
																setActiveVoiceSample(vp.preset);
																faizaVoicePlayer.unlockAudio();
																faizaVoicePlayer.speakWithPreset({
																	preset: vp.preset,
																	text: vp.sampleBengali,
																	voiceId: preferences.voiceId,
																	speed: Number(preferences.voiceSpeed) || .92,
																	volume: Number(preferences.voiceVolume) || 1,
																	onEnd: () => setActiveVoiceSample(null),
																	onError: () => setActiveVoiceSample(null)
																});
															},
															className: "flex-1 py-1.5 rounded-lg text-[11px] font-medium bg-[#B78CFF]/15 text-[#B78CFF] border border-[#B78CFF]/35 hover:bg-[#B78CFF]/25",
															children: "Test বাংলা"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
															type: "button",
															onClick: () => {
																setActiveVoiceSample(vp.preset);
																faizaVoicePlayer.unlockAudio();
																faizaVoicePlayer.speakWithPreset({
																	preset: vp.preset,
																	text: vp.sampleEnglish,
																	voiceId: preferences.voiceId,
																	speed: Number(preferences.voiceSpeed) || .92,
																	volume: Number(preferences.voiceVolume) || 1,
																	onEnd: () => setActiveVoiceSample(null),
																	onError: () => setActiveVoiceSample(null)
																});
															},
															className: "flex-1 py-1.5 rounded-lg text-[11px] font-medium bg-[#77DDF7]/15 text-[#77DDF7] border border-[#77DDF7]/35 hover:bg-[#77DDF7]/25",
															children: "Test English"
														})]
													})
												]
											}, vp.preset);
										})
									})]
								})
							]
						}),
						tab === "AI_MODEL" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "Intelligent Model Routing"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 sm:grid-cols-4 gap-2",
										children: [
											{
												id: "auto",
												label: "Auto Router",
												hint: "Adaptive speed & depth"
											},
											{
												id: "fast",
												label: "Fast Mode",
												hint: "Ultra-low latency"
											},
											{
												id: "smart",
												label: "Smart Mode",
												hint: "Balanced reasoning"
											},
											{
												id: "deep",
												label: "Deep Think",
												hint: "Complex multi-step"
											}
										].map((mode) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void updatePreferences({ routingMode: mode.id }),
											className: `p-2.5 rounded-lg text-left border transition-colors ${(preferences.routingMode || "auto") === mode.id ? "bg-[#17112A] text-[#EAF0FA] border-[#77DDF7]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs font-semibold",
												children: mode.label
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] opacity-75",
												children: mode.hint
											})]
										}, mode.id))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "Base Gemini Model"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: preferences.model,
										onChange: (e) => void updatePreferences({ model: e.target.value }),
										className: "w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "gemini-3.5-flash-lite",
												children: "gemini-3.5-flash-lite (Recommended — Fastest Text & Voice)"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "gemini-3.5-flash",
												children: "gemini-3.5-flash (Standard JARVIS Text & Voice)"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "gemini-4-hydrogen",
												children: "gemini-4-hydrogen (Deep Intelligence & Reasoning)"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "gemini-3.1-flash-lite",
												children: "gemini-3.1-flash-lite (Legacy Lite)"
											})
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "Default Reasoning Depth (Smart Mode)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-3 gap-2",
										children: [
											"LOW",
											"MEDIUM",
											"HIGH"
										].map((lvl) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ thinkingLevel: lvl }),
											className: `py-2 rounded-lg text-xs font-mono border transition-colors ${preferences.thinkingLevel === lvl ? "bg-[#B78CFF] text-[#070911] border-[#B78CFF]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
											children: lvl
										}, lvl))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Persistent Conversational Memory"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Allow FAIZA to remember durable facts and use them as context."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void updatePreferences({ memoryEnabled: !preferences.memoryEnabled }),
										className: `px-3.5 py-2 rounded-lg text-xs font-medium border ${preferences.memoryEnabled ? "bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/40" : "bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent"}`,
										children: preferences.memoryEnabled ? "Enabled" : "Disabled"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Personal Gemini API Key (BYOK)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Manage an optional personal Gemini key and prompt shortcuts in your User Panel."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActivePage("userpanel"),
										className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/40 hover:border-[#77DDF7] shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Manage in User Panel" })]
									})]
								})
							]
						}),
						tab === "VOICE" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "FAIZA Voice Persona"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
										value: preferences.voiceId,
										onChange: (e) => void updatePreferences({ voiceId: e.target.value }),
										className: "w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
										children: VOICE_OPTIONS.map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: v.id,
											children: v.label
										}, v.id))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speaking Speed" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[#77DDF7]",
												children: [preferences.voiceSpeed, "x"]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "range",
											min: .7,
											max: 1.3,
											step: .02,
											value: Number(preferences.voiceSpeed) || .92,
											onChange: (e) => void updatePreferences({ voiceSpeed: Number(e.target.value).toFixed(2) }),
											className: "w-full accent-[#B78CFF]"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice Volume" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[#77DDF7]",
												children: [Math.round((Number(preferences.voiceVolume) || 1) * 100), "%"]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "range",
											min: .1,
											max: 1,
											step: .05,
											value: Number(preferences.voiceVolume) || 1,
											onChange: (e) => void updatePreferences({ voiceVolume: Number(e.target.value).toFixed(2) }),
											className: "w-full accent-[#77DDF7]"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
											children: "Voice Response"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Read FAIZA’s responses aloud automatically."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ autoSpeak: !preferences.autoSpeak }),
											className: `px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${preferences.autoSpeak ? "bg-[#B78CFF]/20 text-[#B78CFF] border-[#B78CFF]/40" : "bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent"}`,
											children: preferences.autoSpeak ? "On" : "Off"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
											children: "Auto-Listening Mode"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Keep hands-free voice ready automatically when permitted."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ autoListening: !preferences.autoListening }),
											className: `px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${preferences.autoListening ? "bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/40" : "bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent"}`,
											children: preferences.autoListening ? "On" : "Off"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
											children: "Proactive Conversation"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Allow natural follow-ups and gentle voice check-ins."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ proactiveConversation: !preferences.proactiveConversation }),
											className: `px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${preferences.proactiveConversation ? "bg-[#B78CFF]/20 text-[#B78CFF] border-[#B78CFF]/40" : "bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent"}`,
											children: preferences.proactiveConversation ? "On" : "Off"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: "Follow-Up Frequency"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: preferences.followUpFrequency,
											onChange: (e) => void updatePreferences({ followUpFrequency: e.target.value }),
											className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Low",
													children: "Low (Minimal follow-ups)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Balanced",
													children: "Balanced (Natural)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "High",
													children: "High (Engaged & curious)"
												})
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: "Call Mode Silence Behavior"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: preferences.silenceBehavior,
											onChange: (e) => void updatePreferences({ silenceBehavior: e.target.value }),
											className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Silent",
													children: "Silent (Wait quietly)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "GentlePrompt",
													children: "Gentle Prompt (Check in once)"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Adaptive",
													children: "Adaptive (Context-aware)"
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
											children: "Quiet Mode"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Suppress all unsolicited voice output."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ quietMode: !preferences.quietMode }),
											className: `px-3.5 py-2 rounded-lg text-xs font-medium border ${preferences.quietMode ? "bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/40" : "bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent"}`,
											children: preferences.quietMode ? "Quiet" : "Off"
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 text-xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4 text-[#77DDF7]" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Microphone Permission:" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[#77DDF7]",
												children: micPermission
											})
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void requestMicPermission(),
											className: "px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15",
											children: "Check Microphone"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												if (isSpeaking) stopSpeaking();
												else speakText("Hi, I'm Faiza. It's really lovely talking with you today.");
											},
											className: "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3.5 h-3.5 text-[#F0A8D5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: isSpeaking ? "Stop Test" : "Test Voice" })]
										})]
									})]
								})
							]
						}),
						tab === "APPEARANCE" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
										className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
										children: "Interface Theme"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 gap-2",
										children: ["dark", "light"].map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void updatePreferences({ theme: t }),
											className: `py-2.5 rounded-lg text-xs font-semibold capitalize border transition-all ${preferences.theme === t ? "faiza-theme-btn border-transparent" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
											children: [t, " Mode"]
										}, t))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: [FAIZA_THEME_COLORS.length, " UI Theme Colors"]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]",
												children: FAIZA_THEME_COLORS.find((t) => t.id === preferences.accentColor)?.name || "Nebula Violet"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => {
													const pool = FAIZA_THEME_COLORS.filter((t) => t.id !== preferences.accentColor);
													const next = pool[Math.floor(Math.random() * pool.length)] ?? FAIZA_THEME_COLORS[0];
													updatePreferences({ accentColor: next.id });
												},
												className: "px-2 py-1 rounded-md text-[10px] font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#070911] text-slate-700 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors",
												children: "Shuffle"
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2",
										children: FAIZA_THEME_COLORS.map((themeItem) => {
											const isSelected = preferences.accentColor === themeItem.id;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void updatePreferences({ accentColor: themeItem.id }),
												style: isSelected ? {
													borderColor: themeItem.primaryHex,
													boxShadow: `0 0 18px ${themeItem.glowRgba}`
												} : void 0,
												className: `p-2.5 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${isSelected ? "bg-slate-900 text-white dark:bg-[#141A2E]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center justify-between gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "w-5 h-5 rounded-full border border-white/25 shrink-0",
														style: { background: `linear-gradient(135deg, ${themeItem.primaryHex}, ${themeItem.secondaryHex})` }
													}), isSelected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "w-2 h-2 rounded-full shrink-0",
														style: { backgroundColor: themeItem.primaryHex }
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[11px] font-semibold truncate",
														children: themeItem.name
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[10px] opacity-70 truncate",
														children: themeItem.tagline
													})]
												})]
											}, themeItem.id);
										})
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: "Font Size"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] text-slate-400 dark:text-[#8E9BB2] capitalize",
											children: preferences.fontSize || "medium"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-3 gap-2",
										children: [
											"small",
											"medium",
											"large"
										].map((sz) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ fontSize: sz }),
											className: `py-2 rounded-lg text-xs font-medium capitalize border transition-colors ${(preferences.fontSize || "medium") === sz ? "bg-[#B78CFF] text-[#070911] border-[#B78CFF]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
											children: sz
										}, sz))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "text-xs font-medium text-slate-700 dark:text-[#EAF0FA]",
											children: "Animation Intensity & Reduced Motion"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] text-slate-400 dark:text-[#8E9BB2]",
											children: "Low = Reduced motion"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-3 gap-2",
										children: [
											"Low",
											"Balanced",
											"High"
										].map((lvl) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void updatePreferences({ animationIntensity: lvl }),
											className: `py-2 rounded-lg text-xs font-medium border transition-colors ${preferences.animationIntensity === lvl ? "bg-[#77DDF7] text-[#070911] border-[#77DDF7]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
											children: lvl === "Low" ? "Low (Reduced)" : lvl
										}, lvl))
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
											children: "Active JARVIS UI Design"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Switch between all 5 live HUD architectures or preview them in the Design Lab."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setActivePage("designlab"),
											className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/45 hover:border-[#77DDF7] shrink-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayoutTemplate, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open UI Design Lab" })]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
										children: UI_DESIGN_OPTIONS.map((opt) => {
											const active = (preferences.uiDesign || "sentinel") === opt.id;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void updatePreferences({ uiDesign: opt.id }),
												className: `p-3 rounded-lg text-left border transition-colors ${active ? "bg-[#17112A] text-[#EAF0FA] border-[#77DDF7]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "font-mono text-[10px]",
													style: { color: opt.accentHex },
													children: opt.optionLabel.toUpperCase()
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-semibold mt-0.5",
													children: opt.name
												})]
											}, opt.id);
										})
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 space-y-2.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex items-center justify-between gap-2",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
												children: "Central AI Visual / Avatar Mode"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
												children: "Choose what renders inside FAIZA's central holographic orbital core."
											})] })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-2",
											children: [
												{
													id: "ai_mask",
													label: "AI Mask",
													sub: "Cybernetic Visor"
												},
												{
													id: "human_hologram",
													label: "Arabian Genie",
													sub: "Anime Genie Hologram"
												},
												{
													id: "girlfriend",
													label: "Girlfriend",
													sub: "Cute Rose Avatar"
												},
												{
													id: "ultron",
													label: "Ultron",
													sub: "Crimson Cyber AI"
												},
												{
													id: "anime_hologram",
													label: "Anime Rig",
													sub: "Expressive SVG Rig"
												},
												{
													id: "ai_orb",
													label: "AI Orb",
													sub: "Luminous Core"
												},
												{
													id: "islamic",
													label: "Islamic",
													sub: "FAIZA Islamic Edition"
												},
												{
													id: "businessman",
													label: "Businessman",
													sub: "CEO & Business Brain"
												},
												{
													id: "savage",
													label: "Savage",
													sub: "No Mercy Roasts"
												}
											].map((av) => {
												const active = avatarMode === av.id;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setAvatarMode(av.id),
													className: `p-3 rounded-lg text-left border transition-colors flex items-center gap-2.5 ${active ? av.id === "ultron" ? "bg-[#1A060A] text-red-100 border-red-500" : av.id === "girlfriend" ? "bg-[#1D0B20] text-pink-100 border-pink-400" : av.id === "islamic" ? "bg-emerald-950/60 text-emerald-100 border-emerald-400" : av.id === "businessman" ? "bg-[#0B1220] text-amber-100 border-amber-400" : av.id === "savage" ? "bg-[#12061E] text-fuchsia-100 border-fuchsia-400" : "bg-[#17112A] text-[#EAF0FA] border-[#8B5CF6]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]"}`,
													children: [
														av.id === "ultron" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: "/assets/aistudio/file_00000000264c82119a79657e3e9b56ef_b22ba27a.png",
															alt: "FAIZA Ultron AI Character preview",
															referrerPolicy: "no-referrer",
															className: "w-10 h-11 rounded-md object-contain bg-[#090406] shrink-0"
														}),
														av.id === "human_hologram" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: HUMAN_HOLOGRAM_IMAGE_SRC,
															alt: "Arabian Genie Hologram preview",
															referrerPolicy: "no-referrer",
															className: "w-10 h-11 rounded-md object-contain bg-[#070810] shrink-0"
														}),
														av.id === "islamic" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: "/assets/aistudio/file_0000000077d8821186eaded27c610b3d_50524518.webp",
															alt: "FAIZA Islamic Edition preview",
															referrerPolicy: "no-referrer",
															className: "w-10 h-11 rounded-md object-contain bg-[#060A14] shrink-0"
														}),
														av.id === "businessman" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: "/assets/aistudio/file_000000007a088211b97bba8cb89c1f07_ac5c38da.webp",
															alt: "FAIZA Businessman CEO preview",
															referrerPolicy: "no-referrer",
															className: "w-10 h-11 rounded-md object-contain bg-[#06070A] shrink-0"
														}),
														av.id === "girlfriend" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: "/assets/aistudio/file_0000000097508211b18120d657f21364_863246f1.png",
															alt: "FAIZA Cute Girlfriend Avatar preview",
															className: "w-10 h-11 rounded-md object-contain bg-[#120718] shrink-0"
														}),
														av.id === "savage" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
															src: "/assets/aistudio/file_00000000d9308211895ec693cace9462_f54ad738.webp",
															alt: "FAIZA Savage Mode preview",
															onError: (e) => {
																e.currentTarget.src = "/assets/faiza-savage-character.webp";
															},
															className: "w-10 h-11 rounded-md object-contain bg-[#090412] shrink-0"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "min-w-0",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "text-xs font-semibold truncate",
																children: av.label
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "text-[10px] opacity-70 mt-0.5 truncate",
																children: av.sub
															})]
														})
													]
												}, av.id);
											})
										}),
										avatarMode === "ultron" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "pt-4",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-red-500/35 bg-[#090507] p-4 space-y-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-sm font-semibold text-red-100",
													children: "Ultron Character Settings"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs text-neutral-400",
													children: "Customize size, position, animations, glow intensity, and fullscreen view."
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UltronSettingsPanel, {
													settings: ultronSettings,
													onChange: updateUltronSettings,
													onReset: resetUltronSettings,
													fullscreenActive: ultronFullscreenOpen,
													onToggleFullscreen: () => setUltronFullscreenOpen(!ultronFullscreenOpen)
												})]
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ItachiSettingsSection, {
											userKey: firebaseUser?.uid || null,
											onOpenResearchHud: () => setActivePage("research")
										})
									]
								})
							]
						}),
						tab === "PRIVACY" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Export Personal Archive"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Download all conversations, memories, notes, and preferences as JSON."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void handleExportAll(),
										className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Export Data" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-rose-400",
										children: "Clear Conversation History"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Permanently delete all chat threads from the database."
									})] }), confirmClearHistory ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setConfirmClearHistory(false),
											className: "px-3 py-1.5 rounded-lg text-xs border border-white/15",
											children: "Cancel"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleClearHistory(),
											className: "px-3 py-1.5 rounded-lg text-xs bg-rose-500 text-white font-medium",
											children: "Confirm Clear"
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setConfirmClearHistory(true),
										className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Clear History" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Gmail OAuth Integration"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: gmailConnected ? `Connected (${gmailModifyGranted ? "Read, Compose, Send & Trash/Modify" : "Least-privilege Baseline: Read, Compose & Send"})` : "Not connected — Gmail is optional and requested only when needed."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: gmailConnected ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => openGmailHub("inbox"),
											className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#77DDF7]/40 text-[#77DDF7]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open Gmail" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												disconnectGmail();
												setStatusNotice("Gmail OAuth token revoked and cleared.");
											},
											className: "px-3 py-2 rounded-lg text-xs font-medium border border-rose-500/35 text-rose-400 hover:bg-rose-500/10",
											children: "Disconnect Gmail"
										})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void connectGmail(),
											className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#77DDF7]/15 text-[#77DDF7] border border-[#77DDF7]/40",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Connect Gmail" })]
										})
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Privacy Policy & Data Disclosure"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Review how FAIZA handles voice, screen vision, memory, and Google OAuth permissions."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
										href: "/privacy",
										target: "_blank",
										rel: "noreferrer",
										className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open Privacy Policy" })]
									})]
								})
							]
						}),
						tab === "ACCOUNT" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Signed in as"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-base font-medium text-slate-900 dark:text-[#EAF0FA]",
											children: userProfile?.displayName || firebaseUser?.displayName || "User"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-mono text-[#77DDF7]",
											children: userProfile?.email || firebaseUser?.email
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-xl border border-[#B78CFF]/35 bg-white dark:bg-[#070911] flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-sm font-medium text-slate-900 dark:text-[#EAF0FA]",
										children: "Personal User Panel & Productivity Hub"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: "Edit display name, view 7-day analytics, run saved routines, use the focus timer, and manage your personal API key."
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActivePage("userpanel"),
										className: "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#B78CFF]/45 text-[#EAF0FA] hover:border-[#77DDF7] shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open User Panel" })]
									})]
								}),
								isAdminUser && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-xl border border-[#77DDF7]/35 bg-[#070911] flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs font-mono text-[#B78CFF]",
											children: ["ROLE: ", userProfile?.adminRole || "SUPER_ADMIN"]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-medium text-[#EAF0FA] mt-0.5",
											children: "FAIZA Admin Control Panel"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-[#8E9BB2]",
											children: "Manage users, lifetime plans, redeem codes, licenses, payments, and device bindings."
										})
									] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActivePage("admin"),
										className: "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] shrink-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open Admin Panel" })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "pt-4 border-t border-slate-200 dark:border-white/10",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void logout(),
										className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/25",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Sign Out" })]
									})
								})
							]
						}),
						tab === "SYSTEM" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-6",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020]",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PermissionStatus, {})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "14-Subsystem Live Diagnostics Center" })]
										}), diagCheckedAt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]",
											children: ["Last verified: ", new Date(diagCheckedAt).toLocaleTimeString()]
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: diagLoading,
											onClick: () => {
												refreshHealth();
												loadMarketDiag();
												runFullDiagnostics();
											},
											className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#77DDF7]/40 text-[#77DDF7] hover:bg-[#77DDF7]/10 disabled:opacity-50",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${diagLoading ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: diagLoading ? "Probing..." : "Run All Probes" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "divide-y divide-slate-200 dark:divide-white/10 text-xs",
										children: subsystems.map((sub) => {
											const badgeStyle = sub.status === "Connected" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/35" : sub.status === "Permission required" ? "bg-amber-500/15 text-amber-400 border-amber-500/35" : sub.status === "Error" ? "bg-rose-500/15 text-rose-400 border-rose-500/35" : sub.status === "Not supported" ? "bg-slate-500/15 text-slate-400 border-slate-500/30" : "bg-slate-500/15 text-slate-300 border-white/15";
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "font-mono font-semibold text-slate-900 dark:text-[#EAF0FA]",
														children: sub.label
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate",
														children: sub.detail
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 shrink-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: `px-2 py-0.5 rounded-md text-[10px] font-mono border ${badgeStyle}`,
														children: sub.status
													}), sub.fixActionLabel && sub.fixActionKey && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => {
															const k = sub.fixActionKey;
															if (k === "fix_mic") (DeviceAutomationBridge.isNativeAndroid() ? DeviceAutomationBridge.requestPermission("microphone") : requestMicPermission()).finally(() => void runFullDiagnostics());
															else if (k === "fix_overlay") DeviceAutomationBridge.requestPermission("overlay").finally(() => void runFullDiagnostics());
															else if (k === "fix_accessibility") DeviceAutomationBridge.requestPermission("accessibility").finally(() => void runFullDiagnostics());
															else if (k === "fix_keyboard") DeviceAutomationBridge.openInputMethodSettings();
															else if (k === "fix_notifications") {
																if (typeof window !== "undefined" && "Notification" in window) Notification.requestPermission().finally(() => void runFullDiagnostics());
																else setActivePage("tasks");
															} else if (k === "connect_gmail") connectGmail().finally(() => void runFullDiagnostics());
															else if (k === "open_gmail") openGmailHub("inbox");
															else if (k === "open_mobile_control") setActivePage("mobile-control");
															else if (k === "open_vision") setActivePage("vision");
															else if (k === "open_memory") setActivePage("memory");
															else if (k === "open_userpanel") setActivePage("userpanel");
														},
														className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-medium border border-[#77DDF7]/40 text-[#77DDF7] hover:bg-[#77DDF7]/10",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wrench, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sub.fixActionLabel })]
													})]
												})]
											}, sub.id);
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "pt-3 border-t border-slate-200 dark:border-white/10 divide-y divide-slate-200 dark:divide-white/10 text-xs",
										children: [{
											label: "TWELVE DATA FEED",
											value: marketStatusDiag ? marketStatusDiag.configured ? `${marketStatusDiag.feedState} (${marketStatusDiag.deliveryMode} · ${marketStatusDiag.keySource})` : "NOT CONFIGURED" : "CHECKING"
										}, {
											label: "DATABASE (CLOUD SQL)",
											value: health?.database || "CHECKING"
										}].map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "py-2.5 flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-slate-500 dark:text-[#8E9BB2]",
												children: row.label
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono font-medium text-right text-emerald-600 dark:text-[#77DDF7]",
												children: row.value
											})]
										}, row.label))
									})
								]
							})]
						}),
						tab === "FOUNDER" && isVerifiedFounder && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FounderBrainTab, {})
					]
				})
			]
		})
	});
};
export { SettingsPage };
