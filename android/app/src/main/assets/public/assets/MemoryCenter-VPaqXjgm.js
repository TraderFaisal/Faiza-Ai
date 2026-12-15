import { O as apiClient, W as __toESM, a as require_jsx_runtime, i as useFaiza, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { $ as Plus, D as X, F as Trash2, J as Search, Wt as Check, rt as Pencil, tt as Pin } from "./index-BuE_WB2o.js";
// src/pages/Memory/MemoryCenter.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var CATEGORIES = [
	{
		id: "ALL",
		label: "All"
	},
	{
		id: "PROFILE",
		label: "Profile"
	},
	{
		id: "PREFERENCES",
		label: "Preferences"
	},
	{
		id: "GOALS",
		label: "Goals"
	},
	{
		id: "INTERESTS",
		label: "Interests"
	},
	{
		id: "PROJECTS",
		label: "Projects"
	},
	{
		id: "LEARNING_PROGRESS",
		label: "Learning"
	},
	{
		id: "IMPORTANT_CONTEXT",
		label: "Context"
	},
	{
		id: "COMMUNICATION_STYLE",
		label: "Style"
	}
];
var MemoryCenter = () => {
	const { memories, refreshMemories, preferences, updatePreferences, memoryCategoryFilter, setMemoryCategoryFilter } = useFaiza();
	const [category, setCategory] = (0, import_react.useState)(memoryCategoryFilter || "ALL");
	const [searchQuery, setSearchQuery] = (0, import_react.useState)("");
	const [showAddForm, setShowAddForm] = (0, import_react.useState)(false);
	const [confirmClear, setConfirmClear] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [editingId, setEditingId] = (0, import_react.useState)(null);
	const [title, setTitle] = (0, import_react.useState)("");
	const [memoryType, setMemoryType] = (0, import_react.useState)("IMPORTANT_CONTEXT");
	const [memoryContent, setMemoryContent] = (0, import_react.useState)("");
	const [importance, setImportance] = (0, import_react.useState)(3);
	(0, import_react.useEffect)(() => {
		if (memoryCategoryFilter && memoryCategoryFilter !== category) {
			setCategory(memoryCategoryFilter);
			refreshMemories(memoryCategoryFilter, searchQuery);
		}
	}, [
		category,
		memoryCategoryFilter,
		refreshMemories,
		searchQuery
	]);
	const handleFilter = (cat, q) => {
		setCategory(cat);
		setMemoryCategoryFilter(cat);
		setSearchQuery(q);
		refreshMemories(cat, q);
	};
	const handleSaveNew = async (e) => {
		e.preventDefault();
		setError(null);
		if (!title.trim() || !memoryContent.trim()) {
			setError("Title and memory details are required.");
			return;
		}
		try {
			await apiClient.createMemory({
				title: title.trim(),
				memoryType,
				memoryContent: memoryContent.trim(),
				importance,
				isPinned: importance >= 5
			});
			setTitle("");
			setMemoryContent("");
			setShowAddForm(false);
			await refreshMemories(category, searchQuery);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to save memory.");
		}
	};
	const startEdit = (m) => {
		setEditingId(m.id);
		setTitle(m.title);
		setMemoryType(m.memoryType);
		setMemoryContent(m.memoryContent);
		setImportance(m.importance);
	};
	const saveEdit = async (id) => {
		await apiClient.updateMemory(id, {
			title: title.trim(),
			memoryType,
			memoryContent: memoryContent.trim(),
			importance
		});
		setEditingId(null);
		setTitle("");
		setMemoryContent("");
		await refreshMemories(category, searchQuery);
	};
	const togglePin = async (m) => {
		await apiClient.updateMemory(m.id, { isPinned: !m.isPinned });
		await refreshMemories(category, searchQuery);
	};
	const handleDelete = async (id) => {
		await apiClient.deleteMemory(id);
		await refreshMemories(category, searchQuery);
	};
	const handleClearAll = async () => {
		await apiClient.clearAllMemories();
		setConfirmClear(false);
		await refreshMemories(category, searchQuery);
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
						children: "Memory Control Center"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]",
						children: "Inspect, pin, edit, or clear what FAIZA remembers across sessions."
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void updatePreferences({ memoryEnabled: !preferences.memoryEnabled }),
								className: `px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${preferences.memoryEnabled ? "bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/40" : "bg-slate-100 dark:bg-[#111827] text-slate-500 dark:text-[#8E9BB2] border-slate-200 dark:border-white/10"}`,
								children: preferences.memoryEnabled ? "Memory Active" : "Memory Paused"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									setEditingId(null);
									setTitle("");
									setMemoryContent("");
									setShowAddForm((v) => !v);
								},
								className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911] hover:bg-[#c8a8ff] transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Add Memory" })]
							}),
							memories.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setConfirmClear(true),
								className: "px-3.5 py-2 rounded-lg text-xs font-medium text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 transition-colors",
								children: "Clear All"
							})
						]
					})]
				}),
				confirmClear && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-sm text-rose-800 dark:text-rose-200",
						children: [
							"Permanently erase all ",
							memories.length,
							" stored memories? This cannot be undone."
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setConfirmClear(false),
							className: "px-3 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-white/15 text-slate-700 dark:text-[#EAF0FA]",
							children: "Cancel"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => void handleClearAll(),
							className: "px-3 py-1.5 rounded-lg text-xs bg-rose-500 text-white font-medium",
							children: "Confirm Erase"
						})]
					})]
				}),
				showAddForm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (e) => void handleSaveNew(e),
					className: "p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]",
								children: "Add New Memory"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setShowAddForm(false),
								className: "text-slate-400 hover:text-white",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
							})]
						}),
						error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-rose-400",
							children: error
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: title,
								onChange: (e) => setTitle(e.target.value),
								placeholder: "Memory title (e.g. Current Goal)",
								className: "sm:col-span-2 px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#B78CFF]"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: memoryType,
								onChange: (e) => setMemoryType(e.target.value),
								className: "px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA]",
								children: CATEGORIES.filter((c) => c.id !== "ALL").map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: c.id,
									children: c.label
								}, c.id))
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							rows: 2,
							value: memoryContent,
							onChange: (e) => setMemoryContent(e.target.value),
							placeholder: "What should FAIZA remember?",
							className: "w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#B78CFF]"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "text-xs text-slate-500 dark:text-[#8E9BB2] flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"Importance (",
									importance,
									"/5)"
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "range",
									min: 1,
									max: 5,
									value: importance,
									onChange: (e) => setImportance(Number(e.target.value)),
									className: "accent-[#B78CFF]"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "px-4 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911]",
								children: "Save Memory"
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col md:flex-row md:items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-1 overflow-x-auto pb-1",
						children: CATEGORIES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => handleFilter(c.id, searchQuery),
							className: `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${category === c.id ? "bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40" : "text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent"}`,
							children: c.label
						}, c.id))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative w-full md:w-64",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: searchQuery,
							onChange: (e) => handleFilter(category, e.target.value),
							placeholder: "Search memories...",
							className: "w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#77DDF7]/60"
						})]
					})]
				}),
				memories.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-10 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-center space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm font-medium text-slate-700 dark:text-[#EAF0FA]",
						children: "No stored memories found"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
						children: "FAIZA automatically remembers helpful context from your chats when Memory is active, or you can add memories manually."
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-1 md:grid-cols-2 gap-4",
					children: memories.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-3",
						children: editingId === m.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: title,
									onChange: (e) => setTitle(e.target.value),
									className: "w-full px-2.5 py-1.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
									rows: 3,
									value: memoryContent,
									onChange: (e) => setMemoryContent(e.target.value),
									className: "w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-end gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setEditingId(null),
										className: "px-2.5 py-1 text-xs text-slate-400",
										children: "Cancel"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void saveEdit(m.id),
										className: "inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs bg-[#77DDF7] text-[#070911] font-medium",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save" })]
									})]
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]",
									children: m.title
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1 shrink-0",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void togglePin(m),
											"aria-label": "Pin memory",
											className: `p-1 rounded hover:bg-white/10 ${m.isPinned ? "text-[#B78CFF]" : "text-slate-400"}`,
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pin, { className: "w-3.5 h-3.5" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => startEdit(m),
											"aria-label": "Edit memory",
											className: "p-1 rounded text-slate-400 hover:text-[#77DDF7]",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "w-3.5 h-3.5" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleDelete(m.id),
											"aria-label": "Delete memory",
											className: "p-1 rounded text-slate-400 hover:text-rose-400",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
										})
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs sm:text-sm text-slate-600 dark:text-[#8E9BB2] leading-relaxed",
								children: m.memoryContent
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 border-t border-slate-200 dark:border-white/5 flex items-center gap-2 text-[11px] font-mono text-slate-400 dark:text-[#8E9BB2]",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[#77DDF7]",
									children: m.memoryType
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"Importance ",
									m.importance,
									"/5"
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: new Date(m.updatedAt).toLocaleDateString() })
							]
						})] })
					}, m.id))
				})
			]
		})
	});
};
export { MemoryCenter };
