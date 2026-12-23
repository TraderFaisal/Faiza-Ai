import { a as resolveApiUrl, c as require_react, d as __toESM, n as require_jsx_runtime, o as resolveWsUrl, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { $ as ShieldCheck, $t as Cpu, At as LoaderCircle, Cn as Activity, G as Square, Kt as FileText, Pt as Layers, Rt as History, Y as SlidersHorizontal, Yt as ExternalLink, an as Clock, at as RotateCcw, cn as CircleCheck, dn as Check, et as ShieldAlert, gn as Bot, h as Markdown, it as Search, ln as ChevronUp, m as remarkGfm, q as Sparkles, rn as CodeXml, st as RefreshCw, tn as Copy, un as ChevronDown, ut as Play, vt as Network, z as TriangleAlert } from "./index-DypMjaRc.js";
import { t as ChartColumn } from "./chart-column-Dl7UF5CO.js";
import { t as CircleQuestionMark } from "./circle-question-mark-39gSUdxc.js";
import { t as Lock } from "./lock-DGff-3_V.js";
import { t as CircleX } from "./circle-x-BO5dFbzw.js";
import { t as Zap } from "./zap-B99uoXu2.js";
import { Ct as auth, St as getDeviceHeaders, kt as onAuthStateChanged, r as useFaiza } from "./FaizaContext-CnRDdlk4.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var TestTubeDiagonal = createLucideIcon("test-tube-diagonal", [
	["path", {
		d: "M21 7 6.82 21.18a2.83 2.83 0 0 1-3.99-.01a2.83 2.83 0 0 1 0-4L17 3",
		key: "1ub6xw"
	}],
	["path", {
		d: "m16 2 6 6",
		key: "1gw87d"
	}],
	["path", {
		d: "M12 16H4",
		key: "1cjfip"
	}]
]);
// src/services/multiAgent/multiAgentClient.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
async function getHeaders() {
	const user = auth.currentUser;
	if (!user) throw new Error("Please sign in to use Multi-Agent Mode.");
	return {
		"Content-Type": "application/json",
		Authorization: `Bearer ${await user.getIdToken()}`,
		...getDeviceHeaders(user.uid)
	};
}
var multiAgentClient = {
	async getCatalog() {
		const res = await fetch(resolveApiUrl("/api/agents/catalog"), { headers: await getHeaders() });
		if (!res.ok) throw new Error("Failed to load multi-agent catalog.");
		return await res.json();
	},
	async getUsage() {
		const res = await fetch(resolveApiUrl("/api/agents/usage"), { headers: await getHeaders() });
		if (!res.ok) throw new Error("Failed to load multi-agent usage.");
		return (await res.json()).summary;
	},
	async listRuns(limit = 20) {
		const res = await fetch(resolveApiUrl(`/api/agents/runs?limit=${limit}`), { headers: await getHeaders() });
		if (!res.ok) throw new Error("Failed to load run history.");
		return (await res.json()).runs || [];
	},
	async getRun(runId) {
		const res = await fetch(resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}`), { headers: await getHeaders() });
		if (!res.ok) throw new Error("Failed to load run details.");
		return (await res.json()).run;
	},
	async startRun(params) {
		const res = await fetch(resolveApiUrl("/api/agents/runs"), {
			method: "POST",
			headers: await getHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.run) throw new Error(data.error || "Failed to launch multi-agent task.");
		return data.run;
	},
	async cancelRun(runId) {
		if (!(await fetch(resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}/cancel`), {
			method: "POST",
			headers: await getHeaders()
		})).ok) throw new Error("Failed to cancel task.");
	},
	async resolveConfirmation(runId, taskId, approved) {
		if (!(await fetch(resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}/confirm`), {
			method: "POST",
			headers: await getHeaders(),
			body: JSON.stringify({
				taskId,
				approved
			})
		})).ok) throw new Error("Failed to send confirmation response.");
	},
	async retryTask(runId, taskId) {
		const res = await fetch(resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}/tasks/${encodeURIComponent(taskId)}/retry`), {
			method: "POST",
			headers: await getHeaders()
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.run) throw new Error(data.error || "Failed to retry task.");
		return data.run;
	},
	async connectLiveStream(params) {
		const user = auth.currentUser;
		if (!user) return { close: () => {} };
		let closed = false;
		let ws = null;
		let reconnectTimer = null;
		const openSocket = async () => {
			if (closed) return;
			try {
				const token = await user.getIdToken();
				const url = resolveWsUrl(`/ws/multi-agent?token=${encodeURIComponent(token)}`);
				ws = new WebSocket(url);
				ws.onopen = () => {
					params.onStatus?.(true);
				};
				ws.onmessage = (evt) => {
					try {
						const parsed = JSON.parse(String(evt.data));
						params.onEvent(parsed);
					} catch {}
				};
				ws.onclose = () => {
					params.onStatus?.(false);
					if (!closed) reconnectTimer = setTimeout(() => {
						openSocket();
					}, 2500);
				};
				ws.onerror = () => {
					params.onStatus?.(false);
				};
			} catch {
				params.onStatus?.(false);
			}
		};
		openSocket();
		return { close: () => {
			closed = true;
			if (reconnectTimer) clearTimeout(reconnectTimer);
			ws?.close();
		} };
	}
};
// src/pages/Agents/AgentModePage.tsx
var import_jsx_runtime = require_jsx_runtime();
var AGENT_ORDER = [
	"master",
	"planner",
	"research",
	"developer",
	"analyst",
	"writer",
	"qa",
	"security"
];
var AGENT_ICONS = {
	master: Cpu,
	planner: Layers,
	research: Search,
	developer: CodeXml,
	analyst: ChartColumn,
	writer: FileText,
	qa: TestTubeDiagonal,
	security: ShieldCheck
};
var STATUS_STYLE = {
	Idle: "bg-slate-500/15 text-slate-300 border-slate-500/30",
	Planning: "bg-violet-500/20 text-violet-200 border-violet-400/40",
	Waiting: "bg-amber-500/15 text-amber-200 border-amber-400/35",
	Working: "bg-sky-500/20 text-sky-200 border-sky-400/45",
	Reviewing: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
	Completed: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
	Failed: "bg-rose-500/20 text-rose-200 border-rose-400/40",
	Cancelled: "bg-zinc-500/20 text-zinc-300 border-zinc-400/35"
};
var RUN_STATUS_STYLE = {
	QUEUED: "bg-slate-500/20 text-slate-200 border-slate-400/30",
	PLANNING: "bg-violet-500/20 text-violet-200 border-violet-400/40",
	RUNNING: "bg-sky-500/20 text-sky-200 border-sky-400/45",
	AWAITING_CONFIRMATION: "bg-amber-500/20 text-amber-200 border-amber-400/50",
	REVIEWING: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
	COMPLETED: "bg-emerald-500/20 text-emerald-200 border-emerald-400/45",
	PARTIAL: "bg-amber-500/20 text-amber-200 border-amber-400/45",
	FAILED: "bg-rose-500/20 text-rose-200 border-rose-400/45",
	CANCELLED: "bg-zinc-500/20 text-zinc-300 border-zinc-400/40"
};
var QUICK_MISSIONS = [
	{
		label: "Feature + QA & Security",
		prompt: "Design and implement a production-ready Express + PostgreSQL rate limiting middleware with Redis fallback, write unit test cases, and audit for security vulnerabilities."
	},
	{
		label: "Research & Compare APIs",
		prompt: "Research and compare weather and geocoding APIs for a mobile app, analyze cost and reliability trade-offs, and produce a concise technical recommendation report."
	},
	{
		label: "Simple Direct Check",
		prompt: "Hello! What time is it and how are you?"
	}
];
function formatDuration(ms) {
	if (!Number.isFinite(ms) || ms <= 0) return "0s";
	if (ms < 1e3) return `${Math.round(ms)}ms`;
	return `${(ms / 1e3).toFixed(1)}s`;
}
function formatCost(usd) {
	if (!Number.isFinite(usd) || usd <= 0) return "$0.0000";
	return `$${usd.toFixed(4)}`;
}
function isSafeHttpUrl(raw) {
	if (!raw) return false;
	try {
		const u = new URL(raw);
		return u.protocol === "https:" || u.protocol === "http:";
	} catch {
		return false;
	}
}
var AgentModePage = () => {
	const { avatarMode, isBusinessModeActive, isIslamicModeActive, isSavageModeActive } = useFaiza();
	const activePersonality = (0, import_react.useMemo)(() => {
		if (isBusinessModeActive) return "business";
		if (isIslamicModeActive) return "islamic";
		if (isSavageModeActive) return "savage";
		if (avatarMode === "girlfriend") return "girlfriend";
		return "normal";
	}, [
		avatarMode,
		isBusinessModeActive,
		isIslamicModeActive,
		isSavageModeActive
	]);
	const [catalog, setCatalog] = (0, import_react.useState)(null);
	const [usageSummary, setUsageSummary] = (0, import_react.useState)(null);
	const [runs, setRuns] = (0, import_react.useState)([]);
	const [activeRunId, setActiveRunId] = (0, import_react.useState)(null);
	const [liveConnected, setLiveConnected] = (0, import_react.useState)(false);
	const [prompt, setPrompt] = (0, import_react.useState)("");
	const [dispatchMode, setDispatchMode] = (0, import_react.useState)("auto");
	const [showBudget, setShowBudget] = (0, import_react.useState)(false);
	const [budget, setBudget] = (0, import_react.useState)({
		maxConcurrency: 3,
		maxRetries: 2,
		maxTotalTokens: 12e4,
		maxTotalCostUsd: .75
	});
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [authReady, setAuthReady] = (0, import_react.useState)(false);
	const [isSignedIn, setIsSignedIn] = (0, import_react.useState)(() => Boolean(auth.currentUser));
	const [showGuide, setShowGuide] = (0, import_react.useState)(false);
	const [hydratingRunId, setHydratingRunId] = (0, import_react.useState)(null);
	const [submitting, setSubmitting] = (0, import_react.useState)(false);
	const [retryingTaskId, setRetryingTaskId] = (0, import_react.useState)(null);
	const [confirmingKey, setConfirmingKey] = (0, import_react.useState)(null);
	const [expandedTasks, setExpandedTasks] = (0, import_react.useState)({});
	const [expandedPerms, setExpandedPerms] = (0, import_react.useState)({});
	const [copiedFinal, setCopiedFinal] = (0, import_react.useState)(false);
	const [errorMsg, setErrorMsg] = (0, import_react.useState)(null);
	const [activeTab, setActiveTab] = (0, import_react.useState)("timeline");
	const activeRunRef = (0, import_react.useRef)(null);
	activeRunRef.current = activeRunId;
	const hydratedRunIdsRef = (0, import_react.useRef)(/* @__PURE__ */ new Set());
	const activeRun = (0, import_react.useMemo)(() => runs.find((r) => r.id === activeRunId) || runs[0] || null, [runs, activeRunId]);
	const mergeRunUpdate = (0, import_react.useCallback)((updated) => {
		if (updated.tasks.length > 0 || updated.workspace.length > 0) hydratedRunIdsRef.current.add(updated.id);
		setRuns((prev) => {
			const idx = prev.findIndex((r) => r.id === updated.id);
			if (idx === -1) return [updated, ...prev];
			const existing = prev[idx];
			const nextItem = updated.tasks.length === 0 && existing.tasks.length > 0 ? {
				...updated,
				tasks: existing.tasks,
				workspace: existing.workspace,
				agentStates: existing.agentStates,
				pendingConfirmations: existing.pendingConfirmations
			} : updated;
			const next = [...prev];
			next[idx] = nextItem;
			return next;
		});
	}, []);
	const hydrateRunDetails = (0, import_react.useCallback)(async (runId, force = false) => {
		if (!auth.currentUser || !runId) return;
		if (!force && hydratedRunIdsRef.current.has(runId)) return;
		hydratedRunIdsRef.current.add(runId);
		setHydratingRunId(runId);
		try {
			const full = await multiAgentClient.getRun(runId);
			mergeRunUpdate(full);
		} catch {
			hydratedRunIdsRef.current.delete(runId);
		} finally {
			setHydratingRunId((curr) => curr === runId ? null : curr);
		}
	}, [mergeRunUpdate]);
	const refreshData = (0, import_react.useCallback)(async () => {
		if (!auth.currentUser) {
			setLoading(false);
			return;
		}
		try {
			const [cat, use, list] = await Promise.all([
				multiAgentClient.getCatalog(),
				multiAgentClient.getUsage(),
				multiAgentClient.listRuns(20)
			]);
			setCatalog(cat);
			setUsageSummary(use);
			setRuns((prev) => {
				const prevById = new Map(prev.map((r) => [r.id, r]));
				return list.map((summary) => {
					const existing = prevById.get(summary.id);
					if (existing && (existing.tasks.length > 0 || existing.workspace.length > 0)) return {
						...summary,
						tasks: existing.tasks,
						workspace: existing.workspace,
						agentStates: existing.agentStates,
						pendingConfirmations: existing.pendingConfirmations
					};
					return summary;
				});
			});
			setBudget((prev) => ({
				...cat.defaultBudget,
				...prev
			}));
			const selectedId = activeRunRef.current || list[0]?.id || null;
			if (!activeRunRef.current && list.length > 0) setActiveRunId(list[0].id);
			if (selectedId) hydrateRunDetails(selectedId);
			setErrorMsg(null);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Unable to load Multi-Agent dashboard.");
		} finally {
			setLoading(false);
		}
	}, [hydrateRunDetails]);
	const handleWsEvent = (0, import_react.useCallback)((evt) => {
		const payload = evt.payload || {};
		if (evt.type === "run:init" && Array.isArray(payload.runs)) {
			const initRuns = payload.runs;
			if (initRuns.length > 0) {
				setRuns((prev) => {
					const byId = new Map(prev.map((r) => [r.id, r]));
					for (const r of initRuns) {
						const existing = byId.get(r.id);
						byId.set(r.id, existing && (existing.tasks.length > 0 || existing.workspace.length > 0) ? {
							...r,
							tasks: existing.tasks,
							workspace: existing.workspace,
							agentStates: existing.agentStates,
							pendingConfirmations: existing.pendingConfirmations
						} : r);
					}
					return Array.from(byId.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
				});
				if (!activeRunRef.current) {
					setActiveRunId(initRuns[0].id);
					hydrateRunDetails(initRuns[0].id);
				}
			}
			return;
		}
		if ((evt.type === "run:created" || evt.type === "run:completed" || evt.type === "run:failed") && payload.snapshot) {
			const snap = payload.snapshot;
			mergeRunUpdate(snap);
			if (evt.type === "run:completed" || evt.type === "run:failed") multiAgentClient.getUsage().then(setUsageSummary).catch(() => {});
			return;
		}
		if (!evt.runId) return;
		setRuns((prev) => prev.map((run) => {
			if (run.id !== evt.runId) return run;
			const next = {
				...run,
				updatedAt: evt.timestamp
			};
			if (evt.type === "run:status") {
				if (typeof payload.status === "string") next.status = payload.status;
				if (payload.agentStates && typeof payload.agentStates === "object") next.agentStates = payload.agentStates;
			} else if (evt.type === "run:plan") {
				next.requiresMultiAgent = Boolean(payload.requiresMultiAgent);
				if (typeof payload.complexity === "string") next.complexity = payload.complexity;
				if (typeof payload.reasoning === "string") next.planReasoning = payload.reasoning;
				if (Array.isArray(payload.tasks)) next.tasks = payload.tasks;
				if (payload.agentStates && typeof payload.agentStates === "object") next.agentStates = payload.agentStates;
			} else if (evt.type === "task:updated" && payload.task) {
				const updatedTask = payload.task;
				next.tasks = next.tasks.some((t) => t.taskId === updatedTask.taskId) ? next.tasks.map((t) => t.taskId === updatedTask.taskId ? updatedTask : t) : [...next.tasks, updatedTask];
				next.agentStates = {
					...next.agentStates,
					[updatedTask.agentId]: updatedTask.status
				};
			} else if (evt.type === "workspace:published" && payload.entry) {
				const entry = payload.entry;
				if (!next.workspace.some((w) => w.id === entry.id)) next.workspace = [...next.workspace, entry];
			} else if (evt.type === "confirmation:required") {
				const taskId = String(payload.taskId || "");
				if (!next.pendingConfirmations.some((c) => c.taskId === taskId) && taskId) {
					next.status = "AWAITING_CONFIRMATION";
					next.pendingConfirmations = [...next.pendingConfirmations, {
						taskId,
						agentId: payload.agentId || "master",
						action: String(payload.action || "sensitive_action"),
						reason: String(payload.reason || "Confirmation required.")
					}];
				}
			} else if (evt.type === "confirmation:resolved") {
				const taskId = String(payload.taskId || "");
				next.pendingConfirmations = next.pendingConfirmations.filter((c) => c.taskId !== taskId);
				if (next.pendingConfirmations.length === 0 && next.status === "AWAITING_CONFIRMATION") next.status = "RUNNING";
			} else if (evt.type === "budget:updated" && payload.usage) next.usage = payload.usage;
			else if (evt.type === "run:cancelled") {
				next.status = "CANCELLED";
				next.pendingConfirmations = [];
				if (payload.agentStates && typeof payload.agentStates === "object") next.agentStates = payload.agentStates;
			}
			return next;
		}));
	}, [hydrateRunDetails, mergeRunUpdate]);
	(0, import_react.useEffect)(() => {
		const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
			setAuthReady(true);
			setIsSignedIn(Boolean(firebaseUser));
			if (!firebaseUser) {
				setLiveConnected(false);
				setLoading(false);
				setErrorMsg(null);
			}
		});
		return () => unsubscribe();
	}, []);
	(0, import_react.useEffect)(() => {
		if (!authReady || !isSignedIn) return;
		setLoading(true);
		refreshData();
		let streamHandle = null;
		let disposed = false;
		multiAgentClient.connectLiveStream({
			onEvent: handleWsEvent,
			onStatus: (connected) => {
				if (!disposed) setLiveConnected(connected);
			}
		}).then((handle) => {
			if (disposed) handle.close();
			else streamHandle = handle;
		});
		return () => {
			disposed = true;
			streamHandle?.close();
		};
	}, [
		authReady,
		isSignedIn,
		handleWsEvent,
		refreshData
	]);
	(0, import_react.useEffect)(() => {
		if (!isSignedIn || !activeRun) return;
		if (activeRun.requiresMultiAgent && activeRun.tasks.length === 0) hydrateRunDetails(activeRun.id);
	}, [
		activeRun,
		hydrateRunDetails,
		isSignedIn
	]);
	(0, import_react.useEffect)(() => {
		if (!activeRun || liveConnected) return;
		if (!(activeRun.status === "QUEUED" || activeRun.status === "PLANNING" || activeRun.status === "RUNNING" || activeRun.status === "AWAITING_CONFIRMATION" || activeRun.status === "REVIEWING")) return;
		const id = setInterval(() => {
			multiAgentClient.getRun(activeRun.id).then(mergeRunUpdate).catch(() => {});
		}, 2500);
		return () => clearInterval(id);
	}, [
		activeRun,
		liveConnected,
		mergeRunUpdate
	]);
	const handleLaunch = async () => {
		const clean = prompt.trim();
		if (!clean || submitting) return;
		setSubmitting(true);
		setErrorMsg(null);
		try {
			const created = await multiAgentClient.startRun({
				prompt: clean,
				dispatchMode,
				activePersonality,
				budget
			});
			mergeRunUpdate(created);
			setActiveRunId(created.id);
			setActiveTab("timeline");
			setPrompt("");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Failed to start task.");
		} finally {
			setSubmitting(false);
		}
	};
	const handleCancel = async (runId) => {
		try {
			await multiAgentClient.cancelRun(runId);
			const updated = await multiAgentClient.getRun(runId).catch(() => null);
			if (updated) mergeRunUpdate(updated);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Unable to cancel task.");
		}
	};
	const handleConfirm = async (runId, taskId, approved) => {
		const key = `${runId}:${taskId}`;
		setConfirmingKey(key);
		try {
			await multiAgentClient.resolveConfirmation(runId, taskId, approved);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Failed to send decision.");
		} finally {
			setConfirmingKey(null);
		}
	};
	const handleRetryTask = async (runId, taskId) => {
		setRetryingTaskId(taskId);
		setErrorMsg(null);
		try {
			const updated = await multiAgentClient.retryTask(runId, taskId);
			mergeRunUpdate(updated);
			multiAgentClient.getUsage().then(setUsageSummary).catch(() => {});
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Failed to retry subtask.");
		} finally {
			setRetryingTaskId(null);
		}
	};
	const handleCopyFinal = async () => {
		if (!activeRun?.finalResult) return;
		try {
			await navigator.clipboard.writeText(activeRun.finalResult);
			setCopiedFinal(true);
			setTimeout(() => setCopiedFinal(false), 2e3);
		} catch {}
	};
	const isRunInProgress = activeRun != null && (activeRun.status === "QUEUED" || activeRun.status === "PLANNING" || activeRun.status === "RUNNING" || activeRun.status === "AWAITING_CONFIRMATION" || activeRun.status === "REVIEWING");
	const waveGroups = (0, import_react.useMemo)(() => {
		if (!activeRun || activeRun.tasks.length === 0) return [];
		const map = /* @__PURE__ */ new Map();
		for (const t of activeRun.tasks) {
			const arr = map.get(t.waveIndex) || [];
			arr.push(t);
			map.set(t.waveIndex, arr);
		}
		return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
	}, [activeRun]);
	const catalogById = (0, import_react.useMemo)(() => {
		const m = /* @__PURE__ */ new Map();
		for (const a of catalog?.agents || []) m.set(a.id, a);
		return m;
	}, [catalog]);
	if (loading || !authReady) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 flex flex-col items-center justify-center gap-3 p-6 bg-[#070911]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
			className: "w-7 h-7 animate-spin",
			style: { color: "var(--faiza-accent)" }
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-mono text-xs tracking-widest text-[#8E9BB2]",
			children: "INITIALIZING MULTI-AGENT ENGINE..."
		})]
	});
	if (!isSignedIn) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 flex flex-col items-center justify-center p-6 bg-[#F4F7FB] dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-md w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-6 text-center space-y-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-12 h-12 rounded-xl mx-auto flex items-center justify-center border",
					style: {
						backgroundColor: "var(--faiza-accent-soft)",
						borderColor: "color-mix(in srgb, var(--faiza-accent) 45%, transparent)"
					},
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Network, {
						className: "w-6 h-6",
						style: { color: "var(--faiza-accent-text)" }
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-lg font-semibold",
					children: "Sign in to launch Multi-Agent Mode"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]",
					children: "Multi-Agent Mode saves your run history, subtasks, shared workspace artifacts, and live stream per account. Please sign in from the main header to get started."
				})
			]
		})
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 min-h-0 faiza-mobile-scroll pb-[max(5.5rem,env(safe-area-inset-bottom))] bg-[#F4F7FB] dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-[1440px] mx-auto p-3 sm:p-5 lg:p-6 space-y-5 pb-20",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-3.5 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-11 h-11 rounded-xl shrink-0 flex items-center justify-center border",
							style: {
								backgroundColor: "var(--faiza-accent-soft)",
								borderColor: "color-mix(in srgb, var(--faiza-accent) 45%, transparent)"
							},
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Network, {
								className: "w-5 h-5",
								style: { color: "var(--faiza-accent-text)" }
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
									className: "font-display text-lg sm:text-xl font-semibold tracking-tight",
									children: "Multi-Agent Team Engine"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono border ${liveConnected ? "bg-emerald-500/15 text-emerald-400 border-emerald-400/35" : "bg-amber-500/15 text-amber-300 border-amber-400/35"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-1.5 h-1.5 rounded-full ${liveConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}` }), liveConnected ? "LIVE STREAM" : "POLLING SYNC"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2] mt-1",
								children: "FAIZA Master orchestrates 7 specialized agents in parallel DAG waves with role-scoped tools, confirmation gates, and structured verification."
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							(catalog?.providers || []).map((prov) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								title: prov.note,
								className: `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border ${prov.configured ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-400/30" : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-[#6F768C] border-slate-200 dark:border-white/10"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-1.5 h-1.5 rounded-full ${prov.configured ? "bg-emerald-400" : "bg-slate-400"}` }), prov.id === "gemini" ? "Gemini" : prov.id === "openrouter" ? prov.configured ? "OpenRouter" : "OpenRouter (OFF)" : prov.configured ? "OpenAI-Compat" : "OpenAI-Compat (OFF)"]
							}, prov.id)),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowGuide((v) => !v),
								className: "inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleQuestionMark, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "How to Use" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void refreshData(),
								"aria-label": "Refresh multi-agent dashboard",
								className: "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:border-[var(--faiza-accent)] hover:text-white transition-colors",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" })
							})
						]
					})]
				}),
				showGuide && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 sm:p-5 space-y-3 text-xs sm:text-sm",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display font-semibold text-sm sm:text-base",
							children: "Quick Guide: Using FAIZA Multi-Agent Mode"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setShowGuide(false),
							className: "text-xs text-slate-500 dark:text-[#8E9BB2] hover:underline",
							children: "Hide"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
						className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 list-none",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-[10px] uppercase tracking-wider",
									style: { color: "var(--faiza-accent-text)" },
									children: "1. Pick Dispatch Mode"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-600 dark:text-[#CBD5EA]",
									children: [
										"Use ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Auto Triage" }),
										" for smart routing, ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Force Team" }),
										" to always invoke specialists, or ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Direct Only" }),
										" for a fast single reply."
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-[10px] uppercase tracking-wider",
									style: { color: "var(--faiza-accent-text)" },
									children: "2. Write & Launch Mission"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-600 dark:text-[#CBD5EA]",
									children: [
										"Type your goal (or click a preset chip), optionally set parallel/token/cost ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Limits" }),
										", then click ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Launch Mission" }),
										" (or Ctrl/Cmd+Enter)."
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-[10px] uppercase tracking-wider",
									style: { color: "var(--faiza-accent-text)" },
									children: "3. Monitor & Approve Gates"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-600 dark:text-[#CBD5EA]",
									children: [
										"Watch the 8-agent cards and ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Execution Timeline" }),
										" waves live. Approve or reject any ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Confirmation Gate" }),
										" for sensitive actions, or hit ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Stop Task" }),
										" anytime."
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-mono text-[10px] uppercase tracking-wider",
									style: { color: "var(--faiza-accent-text)" },
									children: "4. Review, Retry & Reuse"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-slate-600 dark:text-[#CBD5EA]",
									children: [
										"Copy the verified final synthesis, expand individual ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "View Report" }),
										" cards or ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Shared Workspace" }),
										" artifacts, retry failed subtasks, or reload past runs from ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Run History" }),
										"."
									]
								})]
							})
						]
					})]
				}),
				usageSummary && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5",
					children: [
						{
							label: "Total Runs",
							value: String(usageSummary.totalRuns)
						},
						{
							label: "Completed",
							value: String(usageSummary.completedRuns)
						},
						{
							label: "Agent Calls",
							value: String(usageSummary.totalRequests)
						},
						{
							label: "Tokens Used",
							value: usageSummary.totalTokens.toLocaleString()
						},
						{
							label: "Est. Cost",
							value: formatCost(usageSummary.estimatedCostUsd)
						},
						{
							label: "Avg Duration",
							value: formatDuration(usageSummary.avgDurationMs)
						}
					].map((stat) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] px-3 py-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-[#6F768C]",
							children: stat.label
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm sm:text-base font-semibold font-mono mt-0.5 truncate",
							children: stat.value
						})]
					}, stat.label))
				}),
				errorMsg && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-300 flex items-start gap-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 shrink-0 mt-0.5" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "break-words min-w-0 flex-1",
							children: errorMsg
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setErrorMsg(null),
							className: "text-rose-200 hover:underline text-xs shrink-0",
							children: "Dismiss"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 sm:p-5 space-y-3.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap items-center gap-1.5",
								children: [
									{
										id: "auto",
										label: "Auto Triage",
										desc: "Simple → Direct, Complex → Team"
									},
									{
										id: "force_team",
										label: "Force Team",
										desc: "Always use specialists"
									},
									{
										id: "direct",
										label: "Direct Only",
										desc: "Master replies alone"
									}
								].map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									title: opt.desc,
									onClick: () => setDispatchMode(opt.id),
									style: dispatchMode === opt.id ? {
										backgroundColor: "var(--faiza-accent-soft)",
										borderColor: "var(--faiza-accent)",
										color: "var(--faiza-accent-text)"
									} : void 0,
									className: `px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${dispatchMode === opt.id ? "" : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5"}`,
									children: opt.label
								}, opt.id))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-[11px] text-slate-500 dark:text-[#8E9BB2]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-white/10 font-mono",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, {
											className: "w-3 h-3",
											style: { color: "var(--faiza-accent-text)" }
										}),
										"Final Tone: ",
										activePersonality
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setShowBudget((v) => !v),
									className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/10 hover:border-[var(--faiza-accent)] transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Limits" })]
								})]
							})]
						}),
						showBudget && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] block",
										children: [
											"Max Parallel (",
											budget.maxConcurrency ?? 3,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "range",
										min: 1,
										max: 6,
										value: budget.maxConcurrency ?? 3,
										onChange: (e) => setBudget((b) => ({
											...b,
											maxConcurrency: Number(e.target.value)
										})),
										className: "w-full accent-[var(--faiza-accent)]"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] block",
										children: [
											"Max Retries (",
											budget.maxRetries ?? 2,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "range",
										min: 0,
										max: 4,
										value: budget.maxRetries ?? 2,
										onChange: (e) => setBudget((b) => ({
											...b,
											maxRetries: Number(e.target.value)
										})),
										className: "w-full accent-[var(--faiza-accent)]"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] block",
										children: "Token Cap"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: 4e3,
										max: 5e5,
										step: 4e3,
										value: budget.maxTotalTokens ?? 12e4,
										onChange: (e) => setBudget((b) => ({
											...b,
											maxTotalTokens: Number(e.target.value)
										})),
										className: "w-full px-2 py-1 rounded bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 font-mono"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "space-y-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] block",
										children: "Cost Cap (USD)"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "number",
										min: .05,
										max: 10,
										step: .05,
										value: budget.maxTotalCostUsd ?? .75,
										onChange: (e) => setBudget((b) => ({
											...b,
											maxTotalCostUsd: Number(e.target.value)
										})),
										className: "w-full px-2 py-1 rounded bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 font-mono"
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							value: prompt,
							onChange: (e) => setPrompt(e.target.value),
							onKeyDown: (e) => {
								if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
									e.preventDefault();
									handleLaunch();
								}
							},
							rows: 3,
							placeholder: "Describe a complex engineering, research, security, analysis, or writing mission for FAIZA's AI team...",
							className: "w-full rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 px-3.5 py-3 text-sm text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none focus:border-[var(--faiza-accent)] resize-y min-h-[84px]"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5",
								children: QUICK_MISSIONS.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setPrompt(preset.prompt),
									className: "px-2.5 py-1 rounded-lg text-[11px] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#A2A8BC] hover:border-[var(--faiza-accent)] transition-colors",
									children: preset.label
								}, preset.label))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 shrink-0",
								children: [isRunInProgress && activeRun && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void handleCancel(activeRun.id),
									className: "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/20 text-rose-200 border border-rose-400/40 hover:bg-rose-500/30 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-3.5 h-3.5 fill-current" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Stop Task" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: submitting || !prompt.trim(),
									onClick: () => void handleLaunch(),
									className: "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold faiza-theme-btn hover:opacity-95 transition-opacity disabled:opacity-45",
									children: [submitting ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-4 h-4 fill-current" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: submitting ? "Dispatching..." : "Launch Mission" })]
								})]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-500 dark:text-[#6F768C]",
							children: "Specialists operate strictly inside neutral technical roles with isolated context. Your active FAIZA personality applies only to the Master Agent's final synthesis."
						})
					]
				}),
				activeRun && activeRun.pendingConfirmations.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-2xl border border-amber-400/60 bg-amber-500/10 p-4 space-y-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-amber-300 font-semibold text-sm",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Explicit Confirmation Required" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-2.5",
						children: activeRun.pendingConfirmations.map((conf) => {
							const key = `${activeRun.id}:${conf.taskId}`;
							const busy = confirmingKey === key;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl border border-amber-400/35 bg-[#0C1220]/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-xs font-mono text-amber-300",
										children: [
											catalogById.get(conf.agentId)?.name || conf.agentId,
											" · ",
											conf.action
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs sm:text-sm text-[#EAF0FA] mt-0.5 break-words",
										children: conf.reason
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleConfirm(activeRun.id, conf.taskId, false),
										className: "px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 disabled:opacity-50",
										children: "Reject"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleConfirm(activeRun.id, conf.taskId, true),
										className: "px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/25 text-emerald-100 border border-emerald-400/50 hover:bg-emerald-500/35 disabled:opacity-50",
										children: "Approve & Continue"
									})]
								})]
							}, conf.taskId);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "space-y-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
							className: "text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2] flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bot, {
								className: "w-3.5 h-3.5",
								style: { color: "var(--faiza-accent-text)" }
							}), "Autonomous Team Status (8 Agents)"]
						}), activeRun && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]",
							children: ["Peak Parallel: ", activeRun.usage.peakParallelTasks]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3",
						children: AGENT_ORDER.map((id) => {
							const meta = catalogById.get(id);
							const Icon = AGENT_ICONS[id];
							const state = activeRun?.agentStates?.[id] || "Idle";
							const activeTask = activeRun?.tasks.find((t) => t.agentId === id);
							const showPerm = Boolean(expandedPerms[id]);
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-3.5 flex flex-col gap-2.5 min-w-0",
								style: {
									borderTopWidth: 2,
									borderTopColor: meta?.accentHex || "var(--faiza-accent)"
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2.5 min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-white/5",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
													className: "w-4 h-4",
													style: { color: meta?.accentHex || "#77DDF7" }
												})
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs font-semibold truncate",
													children: meta?.name || id
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate",
													children: meta?.shortRole || "Specialist"
												})]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${STATUS_STYLE[state]}`,
											children: [(state === "Working" || state === "Planning" || state === "Reviewing") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-2.5 h-2.5 animate-spin" }), state]
										})]
									}),
									activeTask ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 px-2.5 py-2 text-[11px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-medium truncate",
											children: activeTask.title
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500 dark:text-[#6F768C] mt-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "truncate",
												children: activeTask.modelUsed || meta?.defaultGeminiModel || "auto"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatDuration(activeTask.durationMs) })]
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-500 dark:text-[#6F768C] line-clamp-2",
										children: meta?.description
									}),
									meta && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "mt-auto pt-1 border-t border-slate-200/70 dark:border-white/5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setExpandedPerms((prev) => ({
												...prev,
												[id]: !prev[id]
											})),
											className: "w-full flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-2.5 h-2.5" }),
													meta.toolPermissions.allowedTools.length,
													" allowed tools"
												]
											}), showPerm ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3 h-3" })]
										}), showPerm && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "mt-2 space-y-1.5 text-[10px] text-slate-600 dark:text-[#A2A8BC]",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: meta.toolPermissions.capabilitiesSummary }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													className: "flex flex-wrap gap-1",
													children: meta.toolPermissions.allowedTools.slice(0, 6).map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 font-mono",
														children: t
													}, t))
												}),
												meta.toolPermissions.confirmationRequiredTools.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-amber-400",
													children: ["Gated: ", meta.toolPermissions.confirmationRequiredTools.join(", ")]
												})
											]
										})]
									})
								]
							}, id);
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-1 xl:grid-cols-12 gap-5 items-start",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "xl:col-span-8 space-y-4 min-w-0",
						children: [
							activeRun && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] overflow-hidden",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${RUN_STATUS_STYLE[activeRun.status]}`,
											children: activeRun.status
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-mono text-slate-500 dark:text-[#8E9BB2] truncate",
											children: activeRun.requiresMultiAgent ? `${activeRun.tasks.length} subtasks · ${activeRun.complexity}` : "Direct Master reply"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [activeRun.usage.totalRequests, " req"] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [activeRun.usage.totalTokens.toLocaleString(), " tok"] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatCost(activeRun.usage.estimatedCostUsd) }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatDuration(activeRun.usage.durationMs) }),
											activeRun.finalResult && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => void handleCopyFinal(),
												className: "inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-white/10 hover:border-[var(--faiza-accent)] text-slate-700 dark:text-[#EAF0FA]",
												children: [copiedFinal ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3 text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedFinal ? "Copied" : "Copy" })]
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-4 space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs sm:text-sm font-medium text-slate-700 dark:text-[#CBD5EA] break-words",
											children: activeRun.prompt
										}),
										activeRun.planReasoning && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2] bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 rounded-lg px-3 py-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[10px] uppercase tracking-wider mr-1.5",
												style: { color: "var(--faiza-accent-text)" },
												children: "Plan"
											}), activeRun.planReasoning]
										}),
										activeRun.conflictsResolved.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-2 text-xs text-fuchsia-200 space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-mono text-[10px] uppercase tracking-wider",
												children: "Verification & Conflict Notes"
											}), activeRun.conflictsResolved.map((note, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["• ", note] }, idx))]
										}),
										activeRun.errorMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200",
											children: activeRun.errorMessage
										}),
										activeRun.finalResult ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "rounded-xl bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 p-4 text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none overflow-x-auto break-words",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Markdown, {
												remarkPlugins: [remarkGfm],
												children: activeRun.finalResult
											})
										}) : isRunInProgress ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2.5 text-xs text-sky-300 py-4",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Team is collaborating live... Final synthesis will appear here automatically." })]
										}) : null
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-2",
								children: [
									{
										id: "timeline",
										label: "Execution Timeline",
										icon: Activity
									},
									{
										id: "workspace",
										label: `Shared Workspace (${activeRun?.workspace.length || 0})`,
										icon: Layers
									},
									{
										id: "history",
										label: `Run History (${runs.length})`,
										icon: History,
										mobileOnly: true
									}
								].map((tab) => {
									const Icon = tab.icon;
									const selected = activeTab === tab.id;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActiveTab(tab.id),
										style: selected ? {
											backgroundColor: "var(--faiza-accent-soft)",
											borderColor: "color-mix(in srgb, var(--faiza-accent) 45%, transparent)",
											color: "var(--faiza-accent-text)"
										} : void 0,
										className: `${"mobileOnly" in tab && tab.mobileOnly ? "xl:hidden" : ""} inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${selected ? "" : "border-transparent text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tab.label })]
									}, tab.id);
								})
							}),
							activeTab === "timeline" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-4",
								children: !activeRun ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center text-sm text-slate-500 dark:text-[#8E9BB2]",
									children: "Launch your first mission above to watch FAIZA's specialized agents plan and collaborate in real time."
								}) : hydratingRunId === activeRun.id && waveGroups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Loading specialist subtask reports..." })]
								}) : waveGroups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]",
									children: "This request was handled directly by FAIZA Master Agent without spawning unnecessary specialist subtasks."
								}) : waveGroups.map(([waveIndex, tasks]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-[#8E9BB2]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, {
											className: "w-3.5 h-3.5",
											style: { color: "var(--faiza-accent-text)" }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"WAVE ",
											waveIndex + 1,
											" · ",
											tasks.length > 1 ? `PARALLEL (${tasks.length} agents)` : "SEQUENTIAL"
										] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "grid grid-cols-1 md:grid-cols-2 gap-3",
										children: tasks.map((task) => {
											const meta = catalogById.get(task.agentId);
											const expanded = Boolean(expandedTasks[task.taskId]);
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-3.5 space-y-2.5 min-w-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-start justify-between gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "min-w-0",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "flex flex-wrap items-center gap-1.5",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-[11px] font-mono font-semibold",
																	style: { color: meta?.accentHex || "#77DDF7" },
																	children: meta?.name || task.agentId
																}), task.dependsOn.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-[#6F768C]",
																	children: ["after: ", task.dependsOn.join(", ")]
																})]
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "text-xs sm:text-sm font-semibold mt-0.5 break-words",
																children: task.title
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${STATUS_STYLE[task.status]}`,
															children: [
																task.status === "Completed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-2.5 h-2.5" }),
																task.status === "Failed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "w-2.5 h-2.5" }),
																task.status === "Working" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-2.5 h-2.5 animate-spin" }),
																task.status
															]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatDuration(task.durationMs) }),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [(task.promptTokens + task.completionTokens).toLocaleString(), " tok"] }),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatCost(task.estimatedCostUsd) }),
															task.retryCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "text-amber-400",
																children: ["retries: ", task.retryCount]
															}),
															task.output && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "text-emerald-400",
																children: [
																	"conf: ",
																	Math.round(task.output.confidence * 100),
																	"%"
																]
															})
														]
													}),
													task.errorMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5 break-words",
														children: task.errorMessage
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															onClick: () => setExpandedTasks((prev) => ({
																...prev,
																[task.taskId]: !prev[task.taskId]
															})),
															className: "inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#A2A8BC] hover:text-white",
															children: [expanded ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: expanded ? "Hide Report" : "View Report" })]
														}), (task.status === "Failed" || task.status === "Cancelled") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
															type: "button",
															disabled: retryingTaskId === task.taskId,
															onClick: () => void handleRetryTask(activeRun.id, task.taskId),
															className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-50",
															children: [retryingTaskId === task.taskId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-3 h-3 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Retry Task" })]
														})]
													}),
													expanded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "space-y-2.5 pt-2 text-xs",
														children: [task.output ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
																className: "rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/5 p-3 prose prose-xs dark:prose-invert max-w-none overflow-x-auto break-words",
																children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Markdown, {
																	remarkPlugins: [remarkGfm],
																	children: task.output.result || "_No result text returned._"
																})
															}),
															task.output.evidence.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "space-y-1",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																	className: "font-mono text-[10px] uppercase text-slate-500 dark:text-[#6F768C]",
																	children: "Evidence"
																}), task.output.evidence.map((ev, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																	className: "rounded border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#070911] px-2.5 py-1.5",
																	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																		className: "flex items-center justify-between gap-2",
																		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																			className: "font-mono text-[10px] text-sky-400 truncate",
																			children: ev.title || ev.source
																		}), isSafeHttpUrl(ev.url) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
																			href: ev.url,
																			target: "_blank",
																			rel: "noopener noreferrer",
																			className: "inline-flex items-center gap-0.5 text-[10px] text-sky-300 hover:underline shrink-0",
																			children: ["link", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-2.5 h-2.5" })]
																		})]
																	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																		className: "text-[11px] text-slate-600 dark:text-[#A2A8BC] mt-0.5 break-words",
																		children: ev.snippet
																	})]
																}, i))]
															}),
															task.output.next_action.type !== "none" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "text-[11px] text-slate-500 dark:text-[#8E9BB2]",
																children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "font-mono uppercase text-[10px] mr-1",
																	children: [
																		"Next Action (",
																		task.output.next_action.type,
																		"):"
																	]
																}), task.output.next_action.summary]
															})
														] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-slate-500 dark:text-[#8E9BB2]",
															children: task.description
														}), task.toolOutputs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "space-y-1",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "font-mono text-[10px] uppercase text-slate-500 dark:text-[#6F768C]",
																children: "Tool Calls"
															}), task.toolOutputs.map((to, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
																className: "rounded px-2 py-1 text-[10px] font-mono border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#070911] break-words",
																children: [
																	/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																		className: to.ok ? "text-emerald-400" : "text-rose-400",
																		children: [
																			"[",
																			to.ok ? "OK" : "BLOCKED",
																			"]"
																		]
																	}),
																	" ",
																	to.tool,
																	": ",
																	to.summary.slice(0, 180)
																]
															}, i))]
														})]
													})
												]
											}, task.taskId);
										})
									})]
								}, waveIndex))
							}),
							activeTab === "workspace" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-3",
								children: !activeRun || activeRun.workspace.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]",
									children: "No shared workspace artifacts published yet for this run."
								}) : activeRun.workspace.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4 space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2 min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[11px] font-semibold text-sky-400",
													children: catalogById.get(entry.authorAgentId)?.name || entry.authorAgentId
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-xs font-medium truncate",
													children: entry.title
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono text-[10px] text-emerald-400",
												children: [
													entry.approved ? "APPROVED" : "PENDING",
													" · ",
													Math.round(entry.confidence * 100),
													"%"
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-600 dark:text-[#A2A8BC] line-clamp-4 whitespace-pre-wrap break-words",
											children: entry.summary
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[10px] font-mono text-slate-500 dark:text-[#6F768C]",
											children: ["Visible to: ", entry.visibleToAgents.join(", ")]
										})
									]
								}, entry.id))
							}),
							activeTab === "history" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "xl:hidden space-y-2.5",
								children: runs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2] p-4",
									children: "No past runs yet."
								}) : runs.map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setActiveRunId(r.id);
										setActiveTab("timeline");
										hydrateRunDetails(r.id);
									},
									className: `w-full text-left rounded-xl border p-3 transition-colors ${activeRun?.id === r.id ? "bg-[var(--faiza-accent-soft)] border-[var(--faiza-accent)]" : "bg-white dark:bg-[#0C1220] border-slate-200 dark:border-white/10"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 mb-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `px-1.5 py-0.5 rounded text-[9px] font-mono border ${RUN_STATUS_STYLE[r.status]}`,
											children: r.status
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-mono text-slate-500 dark:text-[#6F768C]",
											children: new Date(r.createdAt).toLocaleTimeString([], {
												hour: "2-digit",
												minute: "2-digit"
											})
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs font-medium line-clamp-2 break-words",
										children: r.prompt
									})]
								}, r.id))
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
						className: "hidden xl:flex xl:col-span-4 flex-col gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] p-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2] flex items-center gap-1.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, {
										className: "w-3.5 h-3.5",
										style: { color: "var(--faiza-accent-text)" }
									}),
									"Run History (",
									runs.length,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void refreshData(),
								className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] hover:text-white",
								children: "Reload"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2 max-h-[640px] overflow-y-auto pr-1",
							children: runs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-[#6F768C] py-6 text-center",
								children: "Past orchestrated missions will appear here."
							}) : runs.map((r) => {
								const selected = activeRun?.id === r.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setActiveRunId(r.id);
										hydrateRunDetails(r.id);
									},
									style: selected ? {
										backgroundColor: "var(--faiza-accent-soft)",
										borderColor: "color-mix(in srgb, var(--faiza-accent) 50%, transparent)"
									} : void 0,
									className: `w-full text-left rounded-xl border p-3 transition-colors ${selected ? "" : "border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#070911] hover:border-white/20"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2 mb-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `px-1.5 py-0.5 rounded text-[9px] font-mono border ${RUN_STATUS_STYLE[r.status]}`,
												children: r.status
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-[#6F768C]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-2.5 h-2.5" }), new Date(r.createdAt).toLocaleString([], {
													month: "short",
													day: "numeric",
													hour: "2-digit",
													minute: "2-digit"
												})]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-medium line-clamp-2 break-words",
											children: r.prompt
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 text-[10px] font-mono text-slate-500 dark:text-[#6F768C] mt-1.5",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: r.requiresMultiAgent ? `${r.tasks.length} agents` : "direct" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [r.usage.totalTokens.toLocaleString(), " tok"] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatCost(r.usage.estimatedCostUsd) })
											]
										})
									]
								}, r.id);
							})
						})]
					})]
				})
			]
		})
	});
};
export { AgentModePage };
