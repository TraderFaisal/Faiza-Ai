import { O as apiClient, W as __toESM, a as require_jsx_runtime, i as useFaiza, m as DeviceAutomationBridge, t as createLucideIcon, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { $ as Plus, A as Volume2, B as Sparkles, Bt as Circle, D as X, F as Trash2, J as Search, Ot as FileText, Vt as CircleCheck, Wt as Check, X as Repeat, Z as RefreshCw, Zt as Bell, rt as Pencil, vt as ListTodo, zt as Clock } from "./index-BuE_WB2o.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var AlarmClock = createLucideIcon("alarm-clock", [
	["circle", {
		cx: "12",
		cy: "13",
		r: "8",
		key: "3y4lt7"
	}],
	["path", {
		d: "M12 9v4l2 2",
		key: "1c63tq"
	}],
	["path", {
		d: "M5 3 2 6",
		key: "18tl5t"
	}],
	["path", {
		d: "m22 6-3-3",
		key: "1opdir"
	}],
	["path", {
		d: "M6.38 18.7 4 21",
		key: "17xu3x"
	}],
	["path", {
		d: "M17.64 18.67 20 21",
		key: "kv2oe2"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Calendar = createLucideIcon("calendar", [
	["path", {
		d: "M8 2v4",
		key: "1cmpym"
	}],
	["path", {
		d: "M16 2v4",
		key: "4m81vk"
	}],
	["rect", {
		width: "18",
		height: "18",
		x: "3",
		y: "4",
		rx: "2",
		key: "1hopcy"
	}],
	["path", {
		d: "M3 10h18",
		key: "8toen8"
	}]
]);
// src/pages/Tasks/TaskCenter.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PRIORITY_STYLES = {
	high: "text-rose-400",
	medium: "text-[#77DDF7]",
	low: "text-slate-400 dark:text-[#8E9BB2]"
};
var REPEAT_LABELS = {
	none: "One-time",
	daily: "Daily",
	weekdays: "Weekdays",
	weekly: "Weekly"
};
function toDateTimeLocal(iso) {
	if (!iso) return "";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const pad = (n) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function parseBengaliDigits(input) {
	const bn = "০১২৩৪৫৬৭৮৯";
	return input.replace(/[০-৯]/g, (ch) => String(bn.indexOf(ch)));
}
function parseNaturalTaskInput(raw) {
	const normalized = parseBengaliDigits(raw.trim());
	const lower = normalized.toLowerCase();
	let itemType = "task";
	if (/\b(remind|reminder|alarm|alert)\b|মনে\s*করিয়ে|রিমাইন্ডার|অ্যালার্ম/i.test(normalized)) itemType = "reminder";
	else if (/\bnote\b|নোট/i.test(normalized)) itemType = "note";
	let priority = "medium";
	if (/\b(urgent|asap|high|important)\b|জরুরি|গুরুত্বপূর্ণ/i.test(normalized)) priority = "high";
	else if (/\b(low|later|someday)\b/i.test(normalized)) priority = "low";
	let repeatRule = "none";
	if (/\b(every\s*day|daily)\b|প্রতিদিন|রোজ/i.test(normalized)) repeatRule = "daily";
	else if (/\b(weekdays?|mon-fri)\b/i.test(normalized)) repeatRule = "weekdays";
	else if (/\b(every\s*week|weekly)\b|প্রতি\s*সপ্তাহ/i.test(normalized)) repeatRule = "weekly";
	let dueDate = null;
	const now = /* @__PURE__ */ new Date();
	const minMatch = normalized.match(/(?:in\s+|after\s+)?(\d{1,3})\s*(?:min(?:ute)?s?|m\b|মিনিট)/i);
	const hrMatch = normalized.match(/(?:in\s+|after\s+)?(\d{1,2})\s*(?:hours?|hrs?|h\b|ঘন্টা|ঘণ্টা)/i);
	if (minMatch) {
		dueDate = new Date(now.getTime() + Number(minMatch[1]) * 6e4);
		itemType = "reminder";
	} else if (hrMatch) {
		dueDate = new Date(now.getTime() + Number(hrMatch[1]) * 36e5);
		itemType = "reminder";
	} else if (/\btomorrow\b|আগামীকাল|কাল/i.test(normalized)) {
		dueDate = new Date(now.getTime() + 864e5);
		dueDate.setHours(9, 0, 0, 0);
		if (itemType === "task") itemType = "reminder";
	}
	const timeMatch = normalized.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
	if (timeMatch) {
		let h = Number(timeMatch[1]);
		const m = Number(timeMatch[2] || "0");
		const ap = timeMatch[3].toLowerCase();
		if (ap === "pm" && h < 12) h += 12;
		if (ap === "am" && h === 12) h = 0;
		const base = dueDate ? new Date(dueDate) : new Date(now);
		base.setHours(h, m, 0, 0);
		if (!dueDate && base.getTime() <= now.getTime()) base.setDate(base.getDate() + 1);
		dueDate = base;
		if (itemType === "task") itemType = "reminder";
	}
	let cleanTitle = raw.replace(/^(?:remind me(?:\s+to)?|add\s+(?:task|reminder|note)\s*:?|আমাকে\s*মনে\s*করিয়ে\s*দিও)\s*/i, "").trim();
	if (!cleanTitle) cleanTitle = raw.trim();
	if (lower.includes("note:") && cleanTitle.length > 5) cleanTitle = cleanTitle.replace(/^note:\s*/i, "").trim();
	return {
		title: cleanTitle,
		itemType,
		priority,
		dueAt: dueDate ? dueDate.toISOString() : null,
		repeatRule
	};
}
var TaskCenter = () => {
	const { assistantItems, refreshAssistantItems, snoozeAssistantItem, dailyBriefing, refreshDailyBriefing, refreshProactive, speakText, sendMessage, setActivePage, preferences } = useFaiza();
	const [filter, setFilter] = (0, import_react.useState)("all");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [showCreate, setShowCreate] = (0, import_react.useState)(false);
	const [submitting, setSubmitting] = (0, import_react.useState)(false);
	const [quickInput, setQuickInput] = (0, import_react.useState)("");
	const [quickBusy, setQuickBusy] = (0, import_react.useState)(false);
	const [briefingBusy, setBriefingBusy] = (0, import_react.useState)(false);
	const [itemType, setItemType] = (0, import_react.useState)("task");
	const [title, setTitle] = (0, import_react.useState)("");
	const [content, setContent] = (0, import_react.useState)("");
	const [priority, setPriority] = (0, import_react.useState)("medium");
	const [category, setCategory] = (0, import_react.useState)("General");
	const [dueAt, setDueAt] = (0, import_react.useState)("");
	const [repeatRule, setRepeatRule] = (0, import_react.useState)("none");
	const [editingId, setEditingId] = (0, import_react.useState)(null);
	const [editTitle, setEditTitle] = (0, import_react.useState)("");
	const [editContent, setEditContent] = (0, import_react.useState)("");
	const [editPriority, setEditPriority] = (0, import_react.useState)("medium");
	const [editCategory, setEditCategory] = (0, import_react.useState)("General");
	const [editDueAt, setEditDueAt] = (0, import_react.useState)("");
	const [editRepeatRule, setEditRepeatRule] = (0, import_react.useState)("none");
	(0, import_react.useEffect)(() => {
		refreshDailyBriefing();
		refreshProactive();
	}, [refreshDailyBriefing, refreshProactive]);
	const actionableItems = (0, import_react.useMemo)(() => assistantItems.filter((i) => i.itemType === "task" || i.itemType === "reminder"), [assistantItems]);
	const completedCount = (0, import_react.useMemo)(() => actionableItems.filter((i) => i.completed).length, [actionableItems]);
	const progressPct = actionableItems.length > 0 ? Math.round(completedCount / actionableItems.length * 100) : 0;
	const filteredItems = (0, import_react.useMemo)(() => {
		const q = searchQuery.trim().toLowerCase();
		return assistantItems.filter((item) => {
			if (filter === "unfinished" && item.completed) return false;
			if (filter === "completed" && !item.completed) return false;
			if ((filter === "task" || filter === "reminder" || filter === "note") && item.itemType !== filter) return false;
			if (q) {
				if (!`${item.title} ${item.content} ${item.category}`.toLowerCase().includes(q)) return false;
			}
			return true;
		});
	}, [
		assistantItems,
		filter,
		searchQuery
	]);
	const syncNativeAlarm = (item) => {
		if (!DeviceAutomationBridge.isNativeAndroid()) return;
		if (item.completed || !item.dueAt) {
			DeviceAutomationBridge.cancelReminderAlarm(item.id);
			return;
		}
		const triggerMs = new Date(item.dueAt).getTime();
		if (Number.isFinite(triggerMs) && triggerMs > Date.now()) DeviceAutomationBridge.scheduleReminderAlarm({
			itemId: item.id,
			title: item.title,
			body: item.content || "FAIZA Reminder",
			triggerAtMs: triggerMs,
			repeatRule: item.repeatRule || "none",
			speakAloud: !preferences.quietMode
		});
	};
	const handleQuickCreate = async (e) => {
		e.preventDefault();
		if (!quickInput.trim() || quickBusy) return;
		setQuickBusy(true);
		try {
			const parsed = parseNaturalTaskInput(quickInput);
			const created = await apiClient.createAssistantItem({
				itemType: parsed.itemType,
				title: parsed.title,
				content: "",
				priority: parsed.priority,
				category: "Quick Add",
				dueAt: parsed.dueAt,
				repeatRule: parsed.repeatRule
			});
			syncNativeAlarm(created);
			setQuickInput("");
			await Promise.all([
				refreshAssistantItems(),
				refreshDailyBriefing(),
				refreshProactive()
			]);
		} finally {
			setQuickBusy(false);
		}
	};
	const handleCreate = async (e) => {
		e.preventDefault();
		if (!title.trim() || submitting) return;
		setSubmitting(true);
		try {
			const created = await apiClient.createAssistantItem({
				itemType,
				title: title.trim(),
				content: content.trim(),
				priority,
				category: category.trim() || "General",
				dueAt: dueAt ? new Date(dueAt).toISOString() : null,
				repeatRule
			});
			syncNativeAlarm(created);
			setTitle("");
			setContent("");
			setPriority("medium");
			setCategory("General");
			setDueAt("");
			setRepeatRule("none");
			setShowCreate(false);
			await Promise.all([
				refreshAssistantItems(),
				refreshDailyBriefing(),
				refreshProactive()
			]);
		} finally {
			setSubmitting(false);
		}
	};
	const handleToggleComplete = async (item) => {
		const updated = await apiClient.updateAssistantItem(item.id, { completed: !item.completed });
		syncNativeAlarm(updated);
		await Promise.all([
			refreshAssistantItems(),
			refreshDailyBriefing(),
			refreshProactive()
		]);
	};
	const startEdit = (item) => {
		setEditingId(item.id);
		setEditTitle(item.title);
		setEditContent(item.content);
		setEditPriority(item.priority || "medium");
		setEditCategory(item.category || "General");
		setEditDueAt(toDateTimeLocal(item.dueAt));
		setEditRepeatRule(item.repeatRule || "none");
	};
	const handleSaveEdit = async (id) => {
		if (!editTitle.trim()) return;
		const updated = await apiClient.updateAssistantItem(id, {
			title: editTitle.trim(),
			content: editContent.trim(),
			priority: editPriority,
			category: editCategory.trim() || "General",
			dueAt: editDueAt ? new Date(editDueAt).toISOString() : null,
			repeatRule: editRepeatRule
		});
		syncNativeAlarm(updated);
		setEditingId(null);
		await Promise.all([
			refreshAssistantItems(),
			refreshDailyBriefing(),
			refreshProactive()
		]);
	};
	const handleDelete = async (id) => {
		await apiClient.deleteAssistantItem(id);
		if (DeviceAutomationBridge.isNativeAndroid()) DeviceAutomationBridge.cancelReminderAlarm(id);
		await Promise.all([
			refreshAssistantItems(),
			refreshDailyBriefing(),
			refreshProactive()
		]);
	};
	const handleSnooze = async (id, minutes) => {
		await snoozeAssistantItem(id, minutes);
		await refreshDailyBriefing();
	};
	const handleRefreshBriefing = async () => {
		setBriefingBusy(true);
		try {
			await refreshDailyBriefing();
		} finally {
			setBriefingBusy(false);
		}
	};
	const handleSummarizeUnfinished = () => {
		setActivePage("hud");
		sendMessage({ text: "Summarize my unfinished tasks and reminders by priority, and help me decide what to tackle first." });
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-5xl mx-auto space-y-6",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]",
						children: "Personal Daily Assistant"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]",
						children: "Tasks, smart reminders, recurring alarms, and daily briefings — synced across app & floating overlay."
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleSummarizeUnfinished,
							disabled: actionableItems.filter((i) => !i.completed).length === 0,
							className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40 hover:border-[#77DDF7]/60 disabled:opacity-40",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5 text-[#F0A8D5]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Summarize Unfinished" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setShowCreate((v) => !v),
							className: "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911] hover:bg-[#c8a8ff]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: showCreate ? "Close Form" : "New Item" })]
						})]
					})]
				}),
				dailyBriefing && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#11152A] via-[#0C1220] to-[#17112A] border border-[#77DDF7]/35 text-[#EAF0FA] space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-mono text-[11px] tracking-[0.16em] text-[#77DDF7] uppercase",
								children: "DAILY BRIEFING"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-display text-base sm:text-lg font-semibold mt-0.5",
								children: dailyBriefing.greeting
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void speakText(dailyBriefing.spokenSummary, null, true),
									className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#77DDF7] text-[#070911] hover:opacity-90",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speak Briefing" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: briefingBusy,
									onClick: () => void handleRefreshBriefing(),
									"aria-label": "Refresh daily briefing",
									className: "p-2 rounded-lg border border-white/15 bg-white/5 hover:border-[#77DDF7]/60 disabled:opacity-50",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 text-[#77DDF7] ${briefingBusy ? "animate-spin" : ""}` })
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-xl bg-black/25 border border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-[10px] text-[#8E9BB2]",
										children: "OPEN TASKS"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-base font-semibold text-[#EAF0FA]",
										children: dailyBriefing.openTasksCount
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-xl bg-black/25 border border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-[10px] text-[#8E9BB2]",
										children: "REMINDERS"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-base font-semibold text-[#B78CFF]",
										children: dailyBriefing.openRemindersCount
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-xl bg-black/25 border border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-[10px] text-[#8E9BB2]",
										children: "DUE SOON"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-base font-semibold text-[#F0A8D5]",
										children: dailyBriefing.dueSoonCount
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-xl bg-black/25 border border-white/10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-[10px] text-[#8E9BB2]",
										children: "COMPLETED"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-base font-semibold text-emerald-400",
										children: dailyBriefing.completedCount
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-[#CBD5EA] leading-relaxed",
							children: dailyBriefing.spokenSummary
						}),
						dailyBriefing.topPriorities.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap gap-2 pt-1",
							children: dailyBriefing.topPriorities.map((tp) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-[#EAF0FA]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AlarmClock, { className: "w-3 h-3 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tp.title })]
							}, tp.id))
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (e) => void handleQuickCreate(e),
					className: "p-3.5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-[#B78CFF]/30 flex flex-col sm:flex-row gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						value: quickInput,
						onChange: (e) => setQuickInput(e.target.value),
						placeholder: "Quick add: \"Remind me in 15 min to call doctor\", \"২০ মিনিট পর ঔষধ খাওয়া\", \"Review sales tomorrow at 9am\"...",
						className: "flex-1 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "submit",
						disabled: quickBusy || !quickInput.trim(),
						className: "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: quickBusy ? "Adding..." : "Quick Add" })]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs text-[#77DDF7]",
							children: "COMPLETION PROGRESS"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm text-slate-700 dark:text-[#EAF0FA]",
							children: [
								completedCount,
								" of ",
								actionableItems.length,
								" tasks & reminders completed",
								assistantItems.some((i) => i.itemType === "note") ? ` · ${assistantItems.filter((i) => i.itemType === "note").length} notes saved` : ""
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "w-full sm:w-64 space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "PROGRESS" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[#77DDF7]",
								children: [progressPct, "%"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "h-2 rounded-full bg-slate-200 dark:bg-[#070911] overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-full rounded-full bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] transition-all duration-300",
								style: { width: `${progressPct}%` }
							})
						})]
					})]
				}),
				showCreate && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (e) => void handleCreate(e),
					className: "p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-[#B78CFF]/35 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-5 gap-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1",
									children: "TYPE"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: itemType,
									onChange: (e) => setItemType(e.target.value),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "task",
											children: "Task"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "reminder",
											children: "Reminder"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "note",
											children: "Note"
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1",
									children: "PRIORITY"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: priority,
									onChange: (e) => setPriority(e.target.value),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "high",
											children: "High"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "medium",
											children: "Medium"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "low",
											children: "Low"
										})
									]
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1",
									children: "CATEGORY"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: category,
									onChange: (e) => setCategory(e.target.value),
									placeholder: "Work, Study, Personal...",
									className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1",
									children: "DEADLINE / REMIND AT"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "datetime-local",
									value: dueAt,
									onChange: (e) => setDueAt(e.target.value),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
								})] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1",
									children: "REPEAT"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: repeatRule,
									onChange: (e) => setRepeatRule(e.target.value),
									className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "none",
											children: "One-time"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "daily",
											children: "Daily"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "weekdays",
											children: "Weekdays"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "weekly",
											children: "Weekly"
										})
									]
								})] })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								required: true,
								value: title,
								onChange: (e) => setTitle(e.target.value),
								placeholder: "What needs to get done?",
								className: "w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								rows: 2,
								value: content,
								onChange: (e) => setContent(e.target.value),
								placeholder: "Optional notes or context...",
								className: "w-full px-3.5 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-end gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowCreate(false),
								className: "px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15",
								children: "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								disabled: submitting || !title.trim(),
								className: "px-4 py-2 rounded-lg text-xs font-medium bg-[#77DDF7] text-[#070911] disabled:opacity-50",
								children: submitting ? "Saving..." : "Create Item"
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-1.5 overflow-x-auto pb-1",
						children: [
							{
								id: "all",
								label: "All"
							},
							{
								id: "unfinished",
								label: "Unfinished"
							},
							{
								id: "completed",
								label: "Completed"
							},
							{
								id: "task",
								label: "Tasks"
							},
							{
								id: "reminder",
								label: "Reminders"
							},
							{
								id: "note",
								label: "Notes"
							}
						].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setFilter(tab.id),
							className: `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${filter === tab.id ? "bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/45" : "text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent"}`,
							children: tab.label
						}, tab.id))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative w-full sm:w-64",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: searchQuery,
							onChange: (e) => setSearchQuery(e.target.value),
							placeholder: "Filter tasks or notes...",
							className: "w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
						})]
					})]
				}),
				filteredItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-10 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-center space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-slate-700 dark:text-[#EAF0FA]",
						children: "No matching items in this view."
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
						children: "Create an item above or simply tell FAIZA in chat or Call Mode to add a task, reminder, or note."
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-2.5",
					children: filteredItems.map((item) => {
						const isEditing = editingId === item.id;
						const TypeIcon = item.itemType === "reminder" ? Bell : item.itemType === "note" ? FileText : ListTodo;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 transition-colors hover:border-[#B78CFF]/30",
							children: isEditing ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-4 gap-2.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
												value: editPriority,
												onChange: (e) => setEditPriority(e.target.value),
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "high",
														children: "High Priority"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "medium",
														children: "Medium Priority"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "low",
														children: "Low Priority"
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: editCategory,
												onChange: (e) => setEditCategory(e.target.value),
												placeholder: "Category",
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "datetime-local",
												value: editDueAt,
												onChange: (e) => setEditDueAt(e.target.value),
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
												value: editRepeatRule,
												onChange: (e) => setEditRepeatRule(e.target.value),
												className: "px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "none",
														children: "One-time"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "daily",
														children: "Daily"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "weekdays",
														children: "Weekdays"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
														value: "weekly",
														children: "Weekly"
													})
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: editTitle,
										onChange: (e) => setEditTitle(e.target.value),
										className: "w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
										rows: 2,
										value: editContent,
										onChange: (e) => setEditContent(e.target.value),
										className: "w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex justify-end gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setEditingId(null),
											className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs border border-white/15",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Cancel" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void handleSaveEdit(item.id),
											className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs bg-[#77DDF7] text-[#070911] font-medium",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save" })]
										})]
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void handleToggleComplete(item),
										"aria-label": item.completed ? "Mark incomplete" : "Mark complete",
										className: "mt-0.5 text-slate-400 hover:text-[#77DDF7] shrink-0",
										children: item.completed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-5 h-5 text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Circle, { className: "w-5 h-5" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "flex flex-wrap items-center gap-2",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `text-sm font-medium ${item.completed ? "line-through text-slate-400 dark:text-[#8E9BB2]" : "text-slate-900 dark:text-[#EAF0FA]"}`,
													children: item.title
												})
											}),
											item.content && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-slate-600 dark:text-[#8E9BB2] whitespace-pre-wrap",
												children: item.content
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 text-[#B78CFF]",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypeIcon, { className: "w-3 h-3" }), item.itemType.toUpperCase()]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														"aria-hidden": "true",
														children: "·"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: PRIORITY_STYLES[item.priority || "medium"],
														children: [(item.priority || "medium").toUpperCase(), " PRIORITY"]
													}),
													item.category && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														"aria-hidden": "true",
														children: "·"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.category })] }),
													item.repeatRule && item.repeatRule !== "none" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														"aria-hidden": "true",
														children: "·"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 text-[#77DDF7]",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Repeat, { className: "w-3 h-3" }), REPEAT_LABELS[item.repeatRule] || item.repeatRule]
													})] }),
													item.dueAt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														"aria-hidden": "true",
														children: "·"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "inline-flex items-center gap-1 text-[#F0A8D5]",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3 h-3" }), new Date(item.dueAt).toLocaleString([], {
															month: "short",
															day: "numeric",
															hour: "2-digit",
															minute: "2-digit"
														})]
													})] })
												]
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-1 shrink-0",
									children: [
										!item.completed && item.itemType !== "note" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void handleSnooze(item.id, 15),
											title: "Snooze 15 minutes",
											className: "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border border-[#77DDF7]/35 text-[#77DDF7] hover:bg-[#77DDF7]/10",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+15m" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleSnooze(item.id, 60),
											title: "Snooze 1 hour",
											className: "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border border-[#B78CFF]/35 text-[#B78CFF] hover:bg-[#B78CFF]/10",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "+1h" })
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => startEdit(item),
											"aria-label": "Edit item",
											className: "p-1.5 rounded-lg text-slate-400 hover:text-[#77DDF7] hover:bg-white/5",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleDelete(item.id),
											"aria-label": "Delete item",
											className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
										})
									]
								})]
							})
						}, item.id);
					})
				})
			]
		})
	});
};
export { TaskCenter };
