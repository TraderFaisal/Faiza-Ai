import { c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { $ as ShieldCheck, Cn as Activity, F as Volume2, Ht as Globe, Jt as EyeOff, L as User, Ot as Mail, U as Sun, V as Trash2, Xt as Download, an as Clock, at as RotateCcw, cn as CircleCheck, dn as Check, dt as Pin, lt as Plus, mt as Pause, pt as Pencil, q as Sparkles, qt as Eye, st as RefreshCw, ut as Play, vn as Bell, yt as Moon } from "./index-DypMjaRc.js";
import { t as KeyRound } from "./key-round-CczUnJHr.js";
import { t as Laptop } from "./laptop-KHuRSvPU.js";
import { t as Save } from "./save-C6wZuhhA.js";
import { t as Zap } from "./zap-B99uoXu2.js";
import { mt as getThemeColorMeta, r as useFaiza, ut as FAIZA_THEME_COLORS, xt as apiClient } from "./FaizaContext-CnRDdlk4.js";
// src/pages/UserPanel/UserPanelPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PRESET_FOCUS_MINUTES = [
	25,
	15,
	5
];
var UserPanelPage = () => {
	const { firebaseUser, userProfile, entitlement, preferences, updatePreferences, notifications, unreadNotificationsCount, markNotificationRead, markAllNotificationsRead, assistantItems, refreshEntitlement, setActivePage, setHudChatOpen, sendMessage, speakText, openGmailHub, openPublicApisHub } = useFaiza();
	const [panelData, setPanelData] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [notice, setNotice] = (0, import_react.useState)(null);
	const [editingName, setEditingName] = (0, import_react.useState)(false);
	const [nameInput, setNameInput] = (0, import_react.useState)("");
	const [savingName, setSavingName] = (0, import_react.useState)(false);
	const [showShortcutForm, setShowShortcutForm] = (0, import_react.useState)(false);
	const [shortcutTitle, setShortcutTitle] = (0, import_react.useState)("");
	const [shortcutPrompt, setShortcutPrompt] = (0, import_react.useState)("");
	const [shortcutCategory, setShortcutCategory] = (0, import_react.useState)("Productivity");
	const [shortcutVoice, setShortcutVoice] = (0, import_react.useState)(true);
	const [shortcutPinned, setShortcutPinned] = (0, import_react.useState)(false);
	const [savingShortcut, setSavingShortcut] = (0, import_react.useState)(false);
	const [byokLabel, setByokLabel] = (0, import_react.useState)("Personal Gemini Key");
	const [byokInput, setByokInput] = (0, import_react.useState)("");
	const [showByokInput, setShowByokInput] = (0, import_react.useState)(false);
	const [savingByok, setSavingByok] = (0, import_react.useState)(false);
	const [focusMinutes, setFocusMinutes] = (0, import_react.useState)(25);
	const [secondsLeft, setSecondsLeft] = (0, import_react.useState)(1500);
	const [timerRunning, setTimerRunning] = (0, import_react.useState)(false);
	const [selectedTaskId, setSelectedTaskId] = (0, import_react.useState)("");
	const [announceFocusDone, setAnnounceFocusDone] = (0, import_react.useState)(true);
	const loadPanel = (0, import_react.useCallback)(async () => {
		setLoading(true);
		try {
			const data = await apiClient.getUserPanelDashboard();
			setPanelData(data);
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Unable to load User Panel."
			});
		} finally {
			setLoading(false);
		}
	}, []);
	(0, import_react.useEffect)(() => {
		loadPanel();
	}, [loadPanel]);
	(0, import_react.useEffect)(() => {
		setNameInput(userProfile?.displayName || firebaseUser?.displayName || "");
	}, [userProfile?.displayName, firebaseUser?.displayName]);
	(0, import_react.useEffect)(() => {
		if (!timerRunning) return;
		const interval = setInterval(() => {
			setSecondsLeft((prev) => {
				if (prev <= 1) {
					setTimerRunning(false);
					const linkedTask = assistantItems.find((t) => t.id === selectedTaskId);
					setNotice({
						ok: true,
						text: linkedTask ? `Focus session completed for "${linkedTask.title}".` : "Focus session completed. Great work!"
					});
					if (announceFocusDone && !preferences.quietMode) speakText(linkedTask ? `Your focus session for ${linkedTask.title} is complete. Take a short breather when ready.` : "Your focus session is complete. Great job staying on track.");
					return focusMinutes * 60;
				}
				return prev - 1;
			});
		}, 1e3);
		return () => clearInterval(interval);
	}, [
		timerRunning,
		focusMinutes,
		selectedTaskId,
		assistantItems,
		announceFocusDone,
		preferences.quietMode,
		speakText
	]);
	const handleSaveName = async (e) => {
		e.preventDefault();
		const trimmed = nameInput.trim();
		if (!trimmed) return;
		setSavingName(true);
		setNotice(null);
		try {
			await apiClient.updateUserProfile(trimmed);
			await refreshEntitlement();
			setEditingName(false);
			setNotice({
				ok: true,
				text: "Display name updated."
			});
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Failed to update profile name."
			});
		} finally {
			setSavingName(false);
		}
	};
	const handleExportArchive = async () => {
		try {
			const data = await apiClient.exportAllData();
			const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `faiza-user-archive-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
			a.click();
			URL.revokeObjectURL(url);
			setNotice({
				ok: true,
				text: "Personal data archive downloaded as JSON."
			});
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Export failed."
			});
		}
	};
	const handleCreateShortcut = async (e) => {
		e.preventDefault();
		if (!shortcutTitle.trim() || !shortcutPrompt.trim()) return;
		setSavingShortcut(true);
		setNotice(null);
		try {
			await apiClient.createUserShortcut({
				title: shortcutTitle.trim(),
				prompt: shortcutPrompt.trim(),
				category: shortcutCategory,
				useVoice: shortcutVoice,
				isPinned: shortcutPinned
			});
			setShortcutTitle("");
			setShortcutPrompt("");
			setShortcutPinned(false);
			setShowShortcutForm(false);
			setNotice({
				ok: true,
				text: "Routine shortcut saved."
			});
			await loadPanel();
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Failed to save shortcut."
			});
		} finally {
			setSavingShortcut(false);
		}
	};
	const handleRunShortcut = async (shortcut) => {
		try {
			await apiClient.updateUserShortcut(shortcut.id, { incrementUsage: true });
		} catch {}
		setActivePage("hud");
		setHudChatOpen(true);
		sendMessage({
			text: shortcut.prompt,
			speakResponse: shortcut.useVoice && !preferences.quietMode
		});
	};
	const handleToggleShortcutPin = async (shortcut) => {
		try {
			await apiClient.updateUserShortcut(shortcut.id, { isPinned: !shortcut.isPinned });
			await loadPanel();
		} catch {}
	};
	const handleDeleteShortcut = async (id) => {
		try {
			await apiClient.deleteUserShortcut(id);
			await loadPanel();
		} catch {}
	};
	const handleSaveByok = async (e) => {
		e.preventDefault();
		if (!byokInput.trim()) return;
		setSavingByok(true);
		setNotice(null);
		try {
			const updated = await apiClient.saveUserApiKey(byokLabel.trim() || "Personal Gemini Key", byokInput.trim());
			setByokInput("");
			setShowByokInput(false);
			setPanelData((prev) => prev ? {
				...prev,
				personalKey: updated
			} : prev);
			setNotice({
				ok: updated.key?.lastTestStatus === "VALID",
				text: updated.key?.lastTestStatus === "VALID" ? "Your personal Gemini API key is verified, encrypted, and active." : `Saved encrypted key (status: ${updated.key?.lastTestStatus || "UNTESTED"}).`
			});
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Failed to save personal API key."
			});
		} finally {
			setSavingByok(false);
		}
	};
	const handleToggleByok = async () => {
		if (!panelData?.personalKey.key) return;
		setSavingByok(true);
		try {
			const updated = await apiClient.toggleUserApiKey(!panelData.personalKey.key.isActive);
			setPanelData((prev) => prev ? {
				...prev,
				personalKey: updated
			} : prev);
			setNotice({
				ok: true,
				text: updated.key?.isActive ? "Personal Gemini key enabled for your requests." : "Personal Gemini key paused; using platform keys."
			});
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Failed to toggle personal key."
			});
		} finally {
			setSavingByok(false);
		}
	};
	const handleDeleteByok = async () => {
		setSavingByok(true);
		try {
			const updated = await apiClient.deleteUserApiKey();
			setPanelData((prev) => prev ? {
				...prev,
				personalKey: updated
			} : prev);
			setNotice({
				ok: true,
				text: "Personal Gemini key removed."
			});
		} catch (err) {
			setNotice({
				ok: false,
				text: err instanceof Error ? err.message : "Failed to remove personal key."
			});
		} finally {
			setSavingByok(false);
		}
	};
	const openTasks = (0, import_react.useMemo)(() => assistantItems.filter((i) => i.itemType === "task" && !i.completed), [assistantItems]);
	const maxWeeklyMessages = (0, import_react.useMemo)(() => {
		if (!panelData?.weeklyActivity.length) return 1;
		return Math.max(1, ...panelData.weeklyActivity.map((d) => d.messages));
	}, [panelData?.weeklyActivity]);
	const displayName = userProfile?.displayName || firebaseUser?.displayName || "FAIZA User";
	const initials = displayName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("");
	const dailyUsed = entitlement?.dailyMessagesUsed ?? 0;
	const dailyLimit = entitlement?.limits.dailyMessages ?? 40;
	const dailyPct = Math.min(100, Math.round(dailyUsed / Math.max(1, dailyLimit) * 100));
	const memUsed = entitlement?.memoryCount ?? panelData?.stats.memoriesCount ?? 0;
	const memLimit = entitlement?.limits.maxMemories ?? 35;
	const memPct = Math.min(100, Math.round(memUsed / Math.max(1, memLimit) * 100));
	const timerMM = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
	const timerSS = String(secondsLeft % 60).padStart(2, "0");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 min-h-0 faiza-mobile-scroll bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA] p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-6xl mx-auto space-y-6",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start sm:items-center gap-4 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-12 h-12 rounded-2xl bg-gradient-to-br from-[#77DDF7]/25 to-[#B78CFF]/30 border border-[#77DDF7]/45 flex items-center justify-center font-display text-base font-bold text-[#77DDF7] shrink-0",
							children: initials || /* @__PURE__ */ (0, import_jsx_runtime.jsx)(User, { className: "w-5 h-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0 space-y-1",
							children: [editingName ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: handleSaveName,
								className: "flex flex-wrap items-center gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										required: true,
										maxLength: 80,
										value: nameInput,
										onChange: (e) => setNameInput(e.target.value),
										className: "px-3 py-1.5 rounded-lg bg-white dark:bg-[#070911] border border-[#77DDF7]/50 text-sm font-medium focus:outline-none"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "submit",
										disabled: savingName,
										className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#77DDF7] text-[#070911]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingName ? "Saving..." : "Save" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setEditingName(false),
										className: "px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15",
										children: "Cancel"
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
										className: "font-display text-xl sm:text-2xl font-semibold truncate",
										children: displayName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setEditingName(true),
										title: "Edit display name",
										className: "p-1.5 rounded-lg text-slate-400 hover:text-[#77DDF7] hover:bg-white/5",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#17112A] border border-[#B78CFF]/40 text-[#77DDF7]",
										children: [
											entitlement?.effectivePlanName || "FREE",
											" ",
											entitlement?.isLifetime ? "· LIFETIME" : ""
										]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "font-mono text-xs text-slate-500 dark:text-[#8E9BB2] truncate",
								children: [userProfile?.email || firebaseUser?.email, entitlement?.activeLicense ? ` · License ${entitlement.activeLicense.licenseNumber}` : ""]
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => openGmailHub("compose"),
								className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0E162E] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Gmail AI" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => openPublicApisHub(),
								className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0E162E] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Public APIs" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setActivePage("billing"),
								className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] border border-[#B78CFF]/45 text-[#EAF0FA] hover:border-[#77DDF7] whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-3.5 h-3.5 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Plans & License" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleExportArchive(),
								className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Export Archive" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void Promise.all([loadPanel(), refreshEntitlement()]),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Refresh" })]
							})
						]
					})]
				}),
				notice && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: `p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${notice.ok ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-rose-500/40 bg-rose-500/10 text-rose-200"}`,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: notice.text }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setNotice(null),
						className: "underline shrink-0",
						children: "Dismiss"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Daily Messages" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums text-[#77DDF7]",
										children: [
											dailyUsed,
											" / ",
											dailyLimit
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-mono text-2xl font-semibold tabular-nums",
									children: [dailyPct, "%"]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full rounded-full bg-gradient-to-r from-[#77DDF7] to-[#B78CFF]",
										style: { width: `${dailyPct}%` }
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Memory Slots" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "font-mono tabular-nums text-[#B78CFF]",
										children: [
											memUsed,
											" / ",
											memLimit
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-mono text-2xl font-semibold tabular-nums",
									children: [memPct, "%"]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-full rounded-full bg-[#B78CFF]",
										style: { width: `${memPct}%` }
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: "Tasks & Notes"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-mono text-2xl font-semibold tabular-nums",
									children: [
										panelData?.stats.tasksCompleted ?? 0,
										" / ",
										panelData?.stats.tasksTotal ?? 0
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums",
									children: [
										panelData?.stats.notesCount ?? 0,
										" notes · ",
										panelData?.stats.remindersCount ?? 0,
										" reminders"
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: "Conversation Archive"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-2xl font-semibold tabular-nums",
									children: panelData?.stats.totalConversations ?? 0
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums",
									children: [panelData?.stats.totalMessages ?? 0, " total messages"]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-6",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-7 space-y-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
												className: "text-sm font-semibold",
												children: "Saved Shortcuts & Daily Routines"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
												children: "Launch multi-step assistant prompts in one click or voice cue."
											})] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setShowShortcutForm((v) => !v),
											className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7] whitespace-nowrap",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showShortcutForm ? "Close" : "New Shortcut" })]
										})]
									}),
									showShortcutForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: handleCreateShortcut,
										className: "p-4 rounded-xl bg-white dark:bg-[#070911] border border-[#77DDF7]/35 space-y-3 text-xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1",
													children: "Title"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													required: true,
													value: shortcutTitle,
													onChange: (e) => setShortcutTitle(e.target.value),
													placeholder: "Evening Wrap-Up",
													className: "w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
													className: "block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1",
													children: "Category"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
													value: shortcutCategory,
													onChange: (e) => setShortcutCategory(e.target.value),
													className: "w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "Productivity",
															children: "Productivity"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "Planning",
															children: "Planning"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "Conversation",
															children: "Conversation"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "Study",
															children: "Study"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
															value: "Wellness",
															children: "Wellness"
														})
													]
												})] })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1",
												children: "Prompt Instruction"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
												rows: 2,
												required: true,
												value: shortcutPrompt,
												onChange: (e) => setShortcutPrompt(e.target.value),
												placeholder: "Summarize what I got done today and suggest 3 priorities for tomorrow...",
												className: "w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center justify-between gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-4",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
														className: "inline-flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "checkbox",
															checked: shortcutVoice,
															onChange: (e) => setShortcutVoice(e.target.checked)
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speak response" })]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
														className: "inline-flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
															type: "checkbox",
															checked: shortcutPinned,
															onChange: (e) => setShortcutPinned(e.target.checked)
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Pin to top" })]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "submit",
													disabled: savingShortcut,
													className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Save, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingShortcut ? "Saving..." : "Save Routine" })]
												})]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2.5",
										children: loading && !panelData ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-mono text-[#8E9BB2] py-4 text-center",
											children: "Loading your shortcuts..."
										}) : !panelData || panelData.shortcuts.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2] py-4 text-center",
											children: "No routines yet. Create a shortcut to trigger any workflow instantly."
										}) : panelData.shortcuts.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-xs font-semibold truncate",
															children: s.title
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "font-mono text-[10px] text-[#B78CFF]",
															children: s.category
														}),
														s.useVoice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, {
															className: "w-3 h-3 text-[#77DDF7]",
															"aria-label": "Voice enabled"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "font-mono text-[10px] text-slate-400 tabular-nums",
															children: [
																"· ",
																s.usageCount,
																" runs"
															]
														})
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs text-slate-500 dark:text-[#8E9BB2] line-clamp-2",
													children: s.prompt
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1.5 shrink-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => void handleToggleShortcutPin(s),
														title: s.isPinned ? "Unpin" : "Pin",
														className: `p-1.5 rounded-lg border border-slate-200 dark:border-white/10 ${s.isPinned ? "text-[#B78CFF] border-[#B78CFF]/40" : "text-slate-400"}`,
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pin, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => void handleDeleteShortcut(s.id),
														title: "Delete shortcut",
														className: "p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-rose-400 hover:bg-rose-500/10",
														children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => void handleRunShortcut(s),
														className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] whitespace-nowrap",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Run with FAIZA" })]
													})
												]
											})]
										}, s.id))
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-sm font-semibold",
											children: "Deep-Work Focus Timer"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Pair timed work sprints with your open tasks and voice finish cues."
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex items-center gap-1.5",
										children: PRESET_FOCUS_MINUTES.map((mins) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setTimerRunning(false);
												setFocusMinutes(mins);
												setSecondsLeft(mins * 60);
											},
											className: `px-2.5 py-1 rounded-lg font-mono text-xs border ${focusMinutes === mins ? "bg-[#17112A] border-[#77DDF7] text-[#77DDF7]" : "border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]"}`,
											children: [mins, "m"]
										}, mins))
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "font-mono text-4xl font-bold tracking-tight tabular-nums text-[#77DDF7]",
										children: [
											timerMM,
											":",
											timerSS
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
										className: "mt-2 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "checkbox",
											checked: announceFocusDone,
											onChange: (e) => setAnnounceFocusDone(e.target.checked)
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "FAIZA speaks gently when timer completes" })]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col gap-2 min-w-[210px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: selectedTaskId,
											onChange: (e) => setSelectedTaskId(e.target.value),
											className: "px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "",
												children: "No linked task (General focus)"
											}), openTasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: t.id,
												children: t.title
											}, t.id))]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setTimerRunning((r) => !r),
												className: "flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]",
												children: [timerRunning ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: timerRunning ? "Pause" : "Start Focus" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => {
													setTimerRunning(false);
													setSecondsLeft(focusMinutes * 60);
												},
												title: "Reset timer",
												className: "p-2 rounded-lg border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/50",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3.5 h-3.5" })
											})]
										})]
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-sm font-semibold",
											children: "Personal Gemini API Key (BYOK)"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: "Optional encrypted key scoped exclusively to your own requests."
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-mono text-[11px] px-2.5 py-1 rounded-md border ${panelData?.personalKey.allowedByAdmin ? "border-emerald-400/35 text-emerald-300 bg-emerald-500/10" : "border-white/10 text-[#8E9BB2]"}`,
										children: panelData?.personalKey.allowedByAdmin ? "ALLOWED BY ADMIN" : "MANAGED BY PLATFORM"
									})]
								}), !panelData?.personalKey.allowedByAdmin ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: "Your administrator currently manages all AI API keys centrally. No personal API key is needed."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-3",
									children: [panelData.personalKey.hasKey && panelData.personalKey.key && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-[#77DDF7]/35 flex flex-wrap items-center justify-between gap-3 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-semibold",
											children: panelData.personalKey.key.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "font-mono text-[11px] text-[#77DDF7]",
											children: [
												panelData.personalKey.key.keyMasked,
												" ·",
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: panelData.personalKey.key.lastTestStatus === "VALID" ? "text-emerald-400" : "text-amber-300",
													children: panelData.personalKey.key.lastTestStatus
												})
											]
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												disabled: savingByok,
												onClick: () => void handleToggleByok(),
												className: "px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 font-mono text-[11px]",
												children: panelData.personalKey.key.isActive ? "Pause Key" : "Enable Key"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												disabled: savingByok,
												onClick: () => void handleDeleteByok(),
												className: "p-1.5 rounded-lg border border-rose-500/35 text-rose-400 hover:bg-rose-500/10",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
											})]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: handleSaveByok,
										className: "grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: byokLabel,
												onChange: (e) => setByokLabel(e.target.value),
												placeholder: "Key label",
												className: "sm:col-span-4 px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "sm:col-span-5 relative",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: showByokInput ? "text" : "password",
													required: true,
													value: byokInput,
													onChange: (e) => setByokInput(e.target.value),
													placeholder: panelData.personalKey.hasKey ? "Paste new Gemini key to replace..." : "Paste your AIza... Gemini key",
													autoComplete: "off",
													className: "w-full pl-3 pr-9 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setShowByokInput((v) => !v),
													className: "absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white",
													children: showByokInput ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5" })
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "submit",
												disabled: savingByok,
												className: "sm:col-span-3 px-3 py-2 rounded-lg font-semibold bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap",
												children: savingByok ? "Saving..." : "Save & Test Key"
											})
										]
									})]
								})]
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 space-y-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-sm font-semibold",
											children: "7-Day Conversation Activity"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]",
										children: "Messages / day"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-36 flex items-end justify-between gap-2 pt-4",
									children: (panelData?.weeklyActivity || []).map((day) => {
										const pct = Math.max(8, Math.round(day.messages / maxWeeklyMessages * 100));
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex-1 flex flex-col items-center gap-1.5 h-full justify-end",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] text-[#77DDF7] tabular-nums",
													children: day.messages
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "w-full max-w-[34px] flex-1 flex items-end bg-slate-200/70 dark:bg-white/5 rounded-t-md overflow-hidden",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "w-full rounded-t-md bg-gradient-to-t from-[#B78CFF] to-[#77DDF7] transition-all duration-300",
														style: { height: `${day.messages === 0 ? 4 : pct}%` }
													})
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]",
													children: day.label
												})
											]
										}, day.date);
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-sm font-semibold",
											children: "Quick Assistant Controls"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setActivePage("settings"),
											className: "text-xs text-[#77DDF7] hover:underline",
											children: "All Settings"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1",
											children: "Language"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: preferences.language,
											onChange: (e) => void updatePreferences({ language: e.target.value }),
											className: "w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Auto",
													children: "Auto"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "English",
													children: "English"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Bangla",
													children: "Bangla"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "Banglish",
													children: "Banglish"
												})
											]
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1",
											children: "AI Routing"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
											value: preferences.routingMode || "auto",
											onChange: (e) => void updatePreferences({ routingMode: e.target.value }),
											className: "w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "auto",
													children: "Auto Router"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "fast",
													children: "Fast Mode"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "smart",
													children: "Smart Mode"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "deep",
													children: "Deep Think"
												})
											]
										})] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-2.5 pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void updatePreferences({ autoSpeak: !preferences.autoSpeak }),
											className: `flex items-center justify-between px-3 py-2 rounded-lg border ${preferences.autoSpeak ? "bg-[#77DDF7]/15 border-[#77DDF7]/45 text-[#77DDF7]" : "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Auto-Speak" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono font-semibold",
												children: preferences.autoSpeak ? "ON" : "OFF"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void updatePreferences({ theme: preferences.theme === "dark" ? "light" : "dark" }),
											className: "flex items-center justify-between px-3 py-2 rounded-lg border bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1.5",
												children: [preferences.theme === "dark" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { className: "w-3.5 h-3.5 text-[#B78CFF]" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Theme" })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono capitalize",
												children: preferences.theme
											})]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-2 border-t border-slate-200 dark:border-white/10 space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] font-medium text-slate-500 dark:text-[#8E9BB2]",
												children: [FAIZA_THEME_COLORS.length, " UI Theme Colors"]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[11px]",
												style: { color: getThemeColorMeta(preferences.accentColor).primaryHex },
												children: getThemeColorMeta(preferences.accentColor).name
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "flex flex-wrap items-center gap-2",
											children: FAIZA_THEME_COLORS.map((t) => {
												const active = preferences.accentColor === t.id;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													title: `${t.name} — ${t.tagline}`,
													"aria-label": `Select ${t.name} theme`,
													onClick: () => void updatePreferences({ accentColor: t.id }),
													className: `w-6 h-6 rounded-full border transition-transform ${active ? "scale-110 border-white ring-2 ring-white/40" : "border-white/20 hover:scale-105"}`,
													style: {
														background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})`,
														boxShadow: active ? `0 0 12px ${t.glowRgba}` : void 0
													}
												}, t.id);
											})
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4 text-xs",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "w-4 h-4 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
												className: "text-sm font-semibold",
												children: [
													"Notifications (",
													unreadNotificationsCount,
													" unread)"
												]
											})]
										}), unreadNotificationsCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void markAllNotificationsRead(),
											className: "text-[11px] text-[#77DDF7] hover:underline",
											children: "Mark all read"
										})]
									}),
									notifications.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-slate-500 dark:text-[#8E9BB2]",
										children: "No notifications right now."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2 max-h-44 overflow-y-auto pr-1",
										children: notifications.slice(0, 5).map((n) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `p-3 rounded-xl border ${n.isRead ? "bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 opacity-75" : "bg-[#17112A]/60 border-[#B78CFF]/40"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-semibold",
													children: n.title
												}), !n.isRead && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void markNotificationRead(n.id),
													className: "text-[10px] text-[#77DDF7] hover:underline",
													children: "Mark read"
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9BB2]",
												children: n.message
											})]
										}, n.id))
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laptop, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-medium",
												children: "Bound Device Security"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]",
												children: [
													entitlement?.registeredDevices.length || 0,
													" registered · Current:",
													" ",
													entitlement?.currentDeviceId?.slice(0, 12) || "browser"
												]
											})] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `inline-flex items-center gap-1 font-mono text-[11px] ${entitlement?.deviceAuthorized !== false ? "text-emerald-400" : "text-rose-400"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), entitlement?.deviceAuthorized !== false ? "AUTHORIZED" : "MISMATCH"]
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3 text-xs",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-sm font-semibold",
									children: "Recent Account Activity"
								}), !panelData || panelData.recentActivity.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-slate-500 dark:text-[#8E9BB2]",
									children: "No recent security events logged."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "divide-y divide-slate-200 dark:divide-white/10 font-mono text-[11px]",
									children: panelData.recentActivity.slice(0, 6).map((ev) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "py-2 flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[#77DDF7] truncate",
											children: ev.action
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-500 dark:text-[#8E9BB2] shrink-0",
											children: new Date(ev.createdAt).toLocaleDateString()
										})]
									}, ev.id))
								})]
							})
						]
					})]
				})
			]
		})
	});
};
export { UserPanelPage };
