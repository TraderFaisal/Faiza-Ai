import { a as resolveApiUrl, c as require_react, d as __toESM, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { t as ArrowLeft } from "./arrow-left-Dv1ouJco.js";
import { $ as ShieldCheck, G as Square, Jt as EyeOff, Q as Shield, Rt as History, St as Mic, V as Trash2, Y as SlidersHorizontal, bt as Monitor, cn as CircleCheck, dn as Check, et as ShieldAlert, mt as Pause, q as Sparkles, qt as Eye, rt as Send, tn as Copy, ut as Play } from "./index-DypMjaRc.js";
import { Ct as auth, St as getDeviceHeaders, r as useFaiza } from "./FaizaContext-CnRDdlk4.js";
import { t as Laptop } from "./laptop-KHuRSvPU.js";
import { t as Link2 } from "./link-2-BpfVj1j7.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var OctagonX = createLucideIcon("octagon-x", [
	["path", {
		d: "m15 9-6 6",
		key: "1uzhvr"
	}],
	["path", {
		d: "M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z",
		key: "2d38gg"
	}],
	["path", {
		d: "m9 9 6 6",
		key: "z0biqf"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ShieldOff = createLucideIcon("shield-off", [
	["path", {
		d: "m2 2 20 20",
		key: "1ooewy"
	}],
	["path", {
		d: "M5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94a1 1 0 0 0 .67.01c2.35-.82 4.48-1.97 5.9-3.71",
		key: "1jlk70"
	}],
	["path", {
		d: "M9.309 3.652A12.252 12.252 0 0 0 11.24 2.28a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7a9.784 9.784 0 0 1-.08 1.264",
		key: "18rp1v"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ShieldX = createLucideIcon("shield-x", [
	["path", {
		d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
		key: "oel41y"
	}],
	["path", {
		d: "m14.5 9.5-5 5",
		key: "17q4r4"
	}],
	["path", {
		d: "m9.5 9.5 5 5",
		key: "18nt4w"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Unplug = createLucideIcon("unplug", [
	["path", {
		d: "m19 5 3-3",
		key: "yk6iyv"
	}],
	["path", {
		d: "m2 22 3-3",
		key: "19mgm9"
	}],
	["path", {
		d: "M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z",
		key: "goz73y"
	}],
	["path", {
		d: "M7.5 13.5 10 11",
		key: "7xgeeb"
	}],
	["path", {
		d: "M10.5 16.5 13 14",
		key: "10btkg"
	}],
	["path", {
		d: "m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z",
		key: "1snsnr"
	}]
]);
// src/services/skydive/skydiveClient.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
async function getAuthHeaders() {
	const user = auth.currentUser;
	if (!user) throw new Error("Please sign in to use FAIZA SKYDIVE MODE.");
	return {
		"Content-Type": "application/json",
		Authorization: `Bearer ${await user.getIdToken()}`,
		...getDeviceHeaders(user.uid)
	};
}
async function getSkydiveWsUrl() {
	const user = auth.currentUser;
	if (!user) throw new Error("Please sign in first.");
	const token = await user.getIdToken();
	const baseHttp = resolveApiUrl("/ws/skydive");
	let url;
	if (baseHttp.startsWith("http://") || baseHttp.startsWith("https://")) url = new URL(baseHttp);
	else url = new URL(baseHttp, window.location.origin);
	url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
	url.searchParams.set("role", "ui");
	url.searchParams.set("token", token);
	return url.toString();
}
var skydiveClient = {
	async bootstrap() {
		const res = await fetch(resolveApiUrl("/api/skydive/bootstrap"), { headers: await getAuthHeaders() });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Could not load Skydive status.");
		return data;
	},
	async saveSettings(patch) {
		const res = await fetch(resolveApiUrl("/api/skydive/settings"), {
			method: "PUT",
			headers: await getAuthHeaders(),
			body: JSON.stringify(patch)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.settings) throw new Error(data.error || "Could not save settings.");
		return data.settings;
	},
	async startPairing() {
		const res = await fetch(resolveApiUrl("/api/skydive/pair/start"), {
			method: "POST",
			headers: await getAuthHeaders()
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.pairing) throw new Error(data.error || "Could not generate pairing code.");
		return data.pairing;
	},
	async revokeCompanion(companionId) {
		const res = await fetch(resolveApiUrl(`/api/skydive/companions/${encodeURIComponent(companionId)}`), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Could not revoke companion.");
		}
	},
	async runTask(params) {
		const res = await fetch(resolveApiUrl("/api/skydive/tasks"), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify(params)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok || !data.task) throw new Error(data.error || "Could not start Skydive task.");
		return data.task;
	},
	async controlTask(taskId, action) {
		const res = await fetch(resolveApiUrl(`/api/skydive/tasks/${encodeURIComponent(taskId)}/control`), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({ action })
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || "Could not send control signal.");
		return data.task ?? null;
	},
	async emergencyStop() {
		const res = await fetch(resolveApiUrl("/api/skydive/emergency-stop"), {
			method: "POST",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Emergency stop failed.");
		}
	},
	async confirmAction(taskId, approved) {
		const res = await fetch(resolveApiUrl(`/api/skydive/tasks/${encodeURIComponent(taskId)}/confirm`), {
			method: "POST",
			headers: await getAuthHeaders(),
			body: JSON.stringify({ approved })
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Could not send confirmation decision.");
		}
	},
	async clearAuditLogs() {
		const res = await fetch(resolveApiUrl("/api/skydive/audit"), {
			method: "DELETE",
			headers: await getAuthHeaders()
		});
		if (!res.ok) {
			const data = await res.json().catch(() => ({}));
			throw new Error(data.error || "Could not clear audit logs.");
		}
	}
};
// src/types/skydive.ts
var DEFAULT_SKYDIVE_SETTINGS = {
	defaultMode: "dry-run",
	platform: "windows",
	model: "gemini-3.8-flash",
	confirmations: true,
	confirmEveryAction: false,
	allowScreenshots: true,
	cloudVisionConsent: false,
	speakProgress: true,
	boundAppName: ""
};
// src/components/Skydive/SkydiveOrb.tsx
var import_jsx_runtime = require_jsx_runtime();
var STATE_PALETTE = {
	IDLE: {
		core: "#38bdf8",
		ring: "#0284c7",
		glow: "rgba(56, 189, 248, 0.45)",
		label: "Ready",
		pulse: "animate-pulse"
	},
	LISTENING: {
		core: "#22d3ee",
		ring: "#06b6d4",
		glow: "rgba(34, 211, 238, 0.72)",
		label: "Listening",
		pulse: "animate-ping"
	},
	THINKING: {
		core: "#a78bfa",
		ring: "#7c3aed",
		glow: "rgba(167, 139, 250, 0.65)",
		label: "Thinking",
		pulse: "animate-spin"
	},
	EXECUTING: {
		core: "#34d399",
		ring: "#10b981",
		glow: "rgba(52, 211, 153, 0.65)",
		label: "Executing",
		pulse: "animate-spin"
	},
	PAUSED: {
		core: "#fbbf24",
		ring: "#d97706",
		glow: "rgba(251, 191, 36, 0.55)",
		label: "Paused",
		pulse: ""
	},
	WAITING_CONFIRMATION: {
		core: "#fb923c",
		ring: "#ea580c",
		glow: "rgba(251, 146, 60, 0.75)",
		label: "Approval Needed",
		pulse: "animate-pulse"
	},
	COMPLETED: {
		core: "#2dd4bf",
		ring: "#0d9488",
		glow: "rgba(45, 212, 191, 0.6)",
		label: "Completed",
		pulse: ""
	},
	STOPPED: {
		core: "#f43f5e",
		ring: "#be123c",
		glow: "rgba(244, 63, 94, 0.55)",
		label: "Stopped",
		pulse: ""
	},
	ERROR: {
		core: "#fb7185",
		ring: "#e11d48",
		glow: "rgba(251, 113, 133, 0.6)",
		label: "Attention",
		pulse: ""
	}
};
var SkydiveOrb = ({ state, connected, onClick }) => {
	const palette = STATE_PALETTE[state] || STATE_PALETTE.IDLE;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		onClick,
		"aria-label": `FAIZA SKYDIVE status: ${palette.label}. Tap to speak a command.`,
		className: "group relative flex flex-col items-center justify-center focus:outline-none select-none",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03]",
			style: { filter: `drop-shadow(0 0 28px ${palette.glow})` },
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
					viewBox: "0 0 200 200",
					className: "absolute inset-0 w-full h-full",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("radialGradient", {
							id: "skydive-core-grad",
							cx: "50%",
							cy: "45%",
							r: "55%",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
									offset: "0%",
									stopColor: "#ffffff",
									stopOpacity: "0.95"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
									offset: "35%",
									stopColor: palette.core,
									stopOpacity: "0.85"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
									offset: "85%",
									stopColor: palette.ring,
									stopOpacity: "0.35"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", {
									offset: "100%",
									stopColor: "#020617",
									stopOpacity: "0"
								})
							]
						}) }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: "100",
							cy: "100",
							r: "92",
							fill: "none",
							stroke: palette.core,
							strokeOpacity: "0.24",
							strokeWidth: "1",
							strokeDasharray: "6 8"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: "100",
							cy: "100",
							r: "78",
							fill: "none",
							stroke: palette.core,
							strokeOpacity: "0.55",
							strokeWidth: "1.5",
							strokeDasharray: "36 14 10 14",
							className: "origin-center",
							style: { animation: state === "IDLE" ? "spin 28s linear infinite" : "spin 6s linear infinite" }
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: "100",
							cy: "100",
							r: "62",
							fill: "none",
							stroke: palette.ring,
							strokeOpacity: "0.6",
							strokeWidth: "2",
							strokeDasharray: "18 10",
							className: "origin-center",
							style: { animation: state === "EXECUTING" || state === "THINKING" ? "spin 4s linear infinite reverse" : "spin 18s linear infinite reverse" }
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: "100",
							cy: "100",
							r: "46",
							fill: "url(#skydive-core-grad)"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
							cx: "100",
							cy: "100",
							r: "26",
							fill: "none",
							stroke: "#ffffff",
							strokeOpacity: "0.7",
							strokeWidth: "1"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
							d: "M100 12 V24 M100 176 V188 M12 100 H24 M176 100 H188",
							stroke: palette.core,
							strokeOpacity: "0.65",
							strokeWidth: "1.5"
						})
					]
				}),
				state === "LISTENING" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute w-24 h-24 rounded-full border border-cyan-300/60 animate-ping pointer-events-none" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "relative z-10 text-center pointer-events-none",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-[10px] font-mono uppercase tracking-[0.22em] text-slate-950/90 font-semibold",
						children: palette.label
					})
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mt-2 flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-300",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2 h-2 rounded-full ${connected ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-slate-500"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: connected ? "Companion Online" : "Companion Offline · Safe Mode" })]
		})]
	});
};
// src/components/Skydive/SkydiveCompanionPanel.tsx
var SkydiveCompanionPanel = ({ companions, pairing, activeCompanionConnected, onStartPairing, onRevokeCompanion, loading }) => {
	const [copiedCode, setCopiedCode] = (0, import_react.useState)(false);
	const [copiedCmd, setCopiedCmd] = (0, import_react.useState)(false);
	const origin = typeof window !== "undefined" ? window.location.origin : "";
	const pairingSnippet = pairing ? `curl -X POST ${origin}/api/skydive/pair/complete -H "Content-Type: application/json" -d '{"code":"${pairing.code}","name":"My Desktop","platform":"windows"}'` : "";
	const copyText = async (value, target) => {
		try {
			await navigator.clipboard.writeText(value);
			if (target === "code") {
				setCopiedCode(true);
				setTimeout(() => setCopiedCode(false), 1800);
			} else {
				setCopiedCmd(true);
				setTimeout(() => setCopiedCmd(false), 1800);
			}
		} catch {}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-xl border border-cyan-500/25 bg-slate-950/80 backdrop-blur-md p-4 space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laptop, { className: "w-3.5 h-3.5" }), "Desktop Companion Bridge"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] text-slate-400 mt-1",
					children: activeCompanionConnected ? "Your desktop companion is paired and streaming live telemetry." : "Android and web clients cannot control desktop apps until a Windows, macOS, or Linux companion is paired and connected."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => void onStartPairing(),
					disabled: loading,
					className: "shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 transition-colors",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, { className: "w-3.5 h-3.5" }), "Pair Desktop"]
				})]
			}),
			pairing && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-lg border border-cyan-400/35 bg-cyan-950/30 p-3 space-y-2.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] uppercase tracking-wider text-cyan-200/80",
							children: "One-Time Pairing Code (10m expiry)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void copyText(pairing.code, "code"),
							className: "inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-100",
							children: [copiedCode ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), copiedCode ? "Copied" : "Copy"]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-2xl font-mono font-bold tracking-[0.28em] text-white",
						children: pairing.code
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2 pt-1 border-t border-cyan-500/20",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
							className: "text-[10px] text-slate-300 truncate font-mono flex-1",
							children: pairingSnippet
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void copyText(pairingSnippet, "cmd"),
							className: "shrink-0 text-[10px] text-cyan-300 hover:text-white inline-flex items-center gap-1",
							children: [copiedCmd ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3 h-3" }), copiedCmd ? "Copied" : "Copy Exchange"]
						})]
					})
				]
			}),
			companions.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2.5 text-xs text-slate-400 py-2 border-t border-slate-800/80",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Unplug, { className: "w-4 h-4 text-slate-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "No paired desktops yet. Use Dry-Run or Guide mode to preview safely without a companion." })]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-2 border-t border-slate-800/80 pt-3",
				children: companions.map((cmp) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `w-2 h-2 rounded-full shrink-0 ${cmp.connected ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-slate-600"}` }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-medium text-white truncate",
									children: cmp.name
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] font-mono uppercase text-slate-400",
									children: cmp.platform
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-[10px] text-slate-500 mt-0.5 truncate",
							children: [
								cmp.connected ? "Connected live" : "Offline",
								cmp.screenWidth && cmp.screenHeight ? ` · ${cmp.screenWidth}x${cmp.screenHeight}` : "",
								cmp.boundAppName ? ` · Bound: ${cmp.boundAppName}` : ""
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => void onRevokeCompanion(cmp.id),
						title: "Disconnect and revoke pairing",
						className: "shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-rose-300 border border-rose-500/30 hover:bg-rose-500/15 transition-colors",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldOff, { className: "w-3 h-3" }), "Revoke"]
					})]
				}, cmp.id))
			})
		]
	});
};
// src/components/Skydive/SkydiveScreenPreview.tsx
var SkydiveScreenPreview = ({ screenshot, settings, connected, onToggleSetting }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 space-y-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, { className: "w-3.5 h-3.5" }), "Screen Preview"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => onToggleSetting("allowScreenshots", !settings.allowScreenshots),
					className: "inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors",
					children: settings.allowScreenshots ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5 text-cyan-400" }), " Preview On"] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-3.5 h-3.5 text-slate-500" }), " Preview Off"] })
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative aspect-video w-full rounded-lg overflow-hidden border border-slate-800 bg-slate-900/90 flex items-center justify-center",
				children: settings.allowScreenshots && screenshot ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: screenshot.dataUrl,
					alt: "Paired desktop screen preview",
					className: "w-full h-full object-contain"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono text-slate-200 bg-slate-950/75 backdrop-blur px-2 py-1 rounded",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: screenshot.width && screenshot.height ? `${screenshot.width}x${screenshot.height}` : "Live Frame" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: new Date(screenshot.capturedAt).toLocaleTimeString() })]
				})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-center px-6 space-y-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, { className: "w-8 h-8 text-slate-700 mx-auto" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-300",
							children: !settings.allowScreenshots ? "Screen preview is disabled by your privacy settings." : connected ? "Waiting for next screenshot frame from companion..." : "No live desktop frame. Connect a paired companion to stream previews."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[10px] text-slate-500",
							children: "Password and secure credential fields are never read, listed, or drawn over."
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "flex items-start gap-2.5 p-2.5 rounded-lg border border-amber-500/25 bg-amber-500/5 cursor-pointer",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "checkbox",
					checked: settings.cloudVisionConsent,
					onChange: (e) => onToggleSetting("cloudVisionConsent", e.target.checked),
					className: "mt-0.5 accent-amber-400"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-[11px] leading-snug",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "font-medium text-amber-200 flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-3.5 h-3.5 shrink-0" }), "Allow sending screenshots to cloud AI for planning"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-slate-400 mt-0.5",
						children: "Off by default. When enabled, captured frames may be analyzed by your selected Gemini planner model."
					})]
				})]
			})
		]
	});
};
// src/components/Skydive/SkydiveActionLog.tsx
function verdictBadge(entry) {
	if (entry.verdict.action === "deny" || entry.status === "denied") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldX, { className: "w-3 h-3" }), " Blocked"]
	});
	if (entry.verdict.action === "confirm") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-3 h-3" }), entry.verdict.dryRunLabel === "would ask" ? "Would Ask" : "Confirm"]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-3 h-3" }), entry.status === "simulated" ? "Dry-Run" : "Allow"]
	});
}
var SkydiveActionLog = ({ task, onControl, onConfirm }) => {
	const isRunning = task && (task.state === "THINKING" || task.state === "EXECUTING" || task.state === "WAITING_CONFIRMATION");
	const isPaused = task?.state === "PAUSED";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 flex flex-col min-h-[280px]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "text-xs font-mono uppercase tracking-[0.16em] text-cyan-300",
					children: "Live Action Log & Safety Gate"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] text-slate-400 mt-0.5",
					children: task ? task.progressText : "Give FAIZA SKYDIVE a command to see validated Open Skydive steps."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5",
					children: [
						isRunning && !isPaused && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onControl("pause"),
							className: "inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-amber-500/40 text-amber-200 hover:bg-amber-500/15",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: "w-3 h-3" }), " Pause"]
						}),
						isPaused && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onControl("resume"),
							className: "inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/15",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-3 h-3" }), " Resume"]
						}),
						(isRunning || isPaused) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onControl("stop"),
							className: "inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-slate-600 text-slate-200 hover:bg-slate-800",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-3 h-3" }), " Stop"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onControl("emergency_stop"),
							title: "Shortcut: Press Esc twice",
							className: "inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-rose-500/20 border border-rose-500/50 text-rose-200 hover:bg-rose-500/35",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OctagonX, { className: "w-3.5 h-3.5" }), " E-Stop (Esc×2)"]
						})
					]
				})]
			}),
			task?.pendingConfirmation && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "my-3 p-3 rounded-lg border border-amber-400/50 bg-amber-950/35 space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-start justify-between gap-2",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-xs font-semibold text-amber-200 flex items-center gap-1.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-4 h-4 shrink-0" }),
								"Approval required before running step ",
								task.pendingConfirmation.stepIndex
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-white mt-1",
							children: task.pendingConfirmation.description
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-amber-200/80 mt-0.5",
							children: task.pendingConfirmation.reason
						})
					] })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 pt-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onConfirm(true),
						className: "px-3 py-1.5 rounded text-xs font-medium bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 hover:bg-emerald-500/35",
						children: "Approve Step"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onConfirm(false),
						className: "px-3 py-1.5 rounded text-xs font-medium bg-rose-500/20 border border-rose-400/40 text-rose-100 hover:bg-rose-500/35",
						children: "Deny"
					})]
				})]
			}),
			task?.error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-3 p-3 rounded-lg border border-rose-500/35 bg-rose-950/30 text-xs text-rose-200",
				children: task.error
			}),
			task?.summary && task.state === "COMPLETED" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-3 p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/25 text-xs text-emerald-200 flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: task.summary })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-3 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] space-y-2 max-h-[340px] pr-1",
				children: !task || task.steps.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-xs text-slate-500 py-8 text-center",
					children: [
						"No action steps logged yet. Press ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("kbd", {
							className: "px-1.5 py-0.5 rounded bg-slate-800 text-slate-300",
							children: "Esc"
						}),
						" twice anytime for emergency stop."
					]
				}) : task.steps.map((step) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5 space-y-1",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "text-[10px] font-mono text-slate-500",
									children: ["#", step.stepIndex]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-white truncate",
									children: step.description
								})]
							}), verdictBadge(step)]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
								className: "truncate text-cyan-300/85",
								children: step.command
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: step.status })]
						}),
						step.output && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-slate-400",
							children: step.output
						})
					]
				}, step.id))
			})
		]
	});
};
// src/components/Skydive/SkydiveSettingsPanel.tsx
var MODES = [
	{
		id: "dry-run",
		label: "Dry Run",
		note: "Plan & validate only, no input posted"
	},
	{
		id: "guide",
		label: "Guide",
		note: "Explain & point without clicking or typing"
	},
	{
		id: "background",
		label: "Background",
		note: "Single app, refuses manual confirmations"
	},
	{
		id: "drive",
		label: "Drive",
		note: "Live control (requires online companion)"
	}
];
var PLATFORMS = [
	{
		id: "windows",
		label: "Windows"
	},
	{
		id: "macos",
		label: "macOS"
	},
	{
		id: "linux",
		label: "Linux"
	}
];
var SkydiveSettingsPanel = ({ settings, availableModels, onUpdate, saving }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
					className: "text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "w-3.5 h-3.5" }), "Execution & Safety Controls"]
				}), saving && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-[10px] font-mono text-cyan-400",
					children: "Saving..."
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					className: "text-[11px] font-medium text-slate-300",
					children: "Default Execution Mode"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-2 gap-2",
					children: MODES.map((m) => {
						const active = settings.defaultMode === m.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onUpdate({ defaultMode: m.id }),
							className: `text-left p-2.5 rounded-lg border transition-colors ${active ? "border-cyan-400/70 bg-cyan-500/15 text-white" : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs font-semibold",
								children: m.label
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-[10px] text-slate-400 mt-0.5 leading-snug",
								children: m.note
							})]
						}, m.id);
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "text-[11px] font-medium text-slate-300",
						children: "Target OS Shortcuts"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
						value: settings.platform,
						onChange: (e) => onUpdate({ platform: e.target.value }),
						className: "w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400",
						children: PLATFORMS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: p.id,
							children: p.label
						}, p.id))
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "text-[11px] font-medium text-slate-300",
						children: "Planner Model"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
						value: settings.model,
						onChange: (e) => onUpdate({ model: e.target.value }),
						className: "w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400",
						children: availableModels.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: m.id,
							children: m.label
						}, m.id))
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2 pt-2 border-t border-slate-800/80",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-3 h-3 text-cyan-400" }), " Safety Gate Policies"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Ask confirmation before risky actions" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: settings.confirmations,
							onChange: (e) => onUpdate({ confirmations: e.target.checked }),
							className: "accent-cyan-400"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Confirm every single action" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: settings.confirmEveryAction,
							onChange: (e) => onUpdate({ confirmEveryAction: e.target.checked }),
							className: "accent-cyan-400"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "flex items-center justify-between gap-3 text-xs text-slate-200 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Speak progress updates" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: settings.speakProgress,
							onChange: (e) => onUpdate({ speakProgress: e.target.checked }),
							className: "accent-cyan-400"
						})]
					})
				]
			})
		]
	});
};
// src/pages/Skydive/SkydiveModePage.tsx
var QUICK_PROMPTS = [
	"Open YouTube and search for CID",
	"Search Google for RTX 5080 specs",
	"Guide me to clear browser cache",
	"Inspect current screen layout"
];
var SkydiveModePage = () => {
	const { setActivePage, continuousVoiceActive, toggleContinuousVoice, liveUserTranscript, speakText } = useFaiza();
	const [settings, setSettings] = (0, import_react.useState)(DEFAULT_SKYDIVE_SETTINGS);
	const [companions, setCompanions] = (0, import_react.useState)([]);
	const [activeCompanionConnected, setActiveCompanionConnected] = (0, import_react.useState)(false);
	const [latestScreenshot, setLatestScreenshot] = (0, import_react.useState)(null);
	const [tasks, setTasks] = (0, import_react.useState)([]);
	const [selectedTaskId, setSelectedTaskId] = (0, import_react.useState)(null);
	const [auditLogs, setAuditLogs] = (0, import_react.useState)([]);
	const [pairing, setPairing] = (0, import_react.useState)(null);
	const [availableModels, setAvailableModels] = (0, import_react.useState)([{
		id: "gemini-3.8-flash",
		label: "Gemini 3.8 Flash (Fast Planner)",
		provider: "Gemini"
	}]);
	const [promptInput, setPromptInput] = (0, import_react.useState)("");
	const [runMode, setRunMode] = (0, import_react.useState)("dry-run");
	const [savingSettings, setSavingSettings] = (0, import_react.useState)(false);
	const [pairingLoading, setPairingLoading] = (0, import_react.useState)(false);
	const [submitting, setSubmitting] = (0, import_react.useState)(false);
	const [statusError, setStatusError] = (0, import_react.useState)(null);
	const [bottomTab, setBottomTab] = (0, import_react.useState)("history");
	const [wsConnected, setWsConnected] = (0, import_react.useState)(false);
	const lastEscTimeRef = (0, import_react.useRef)(0);
	const lastSpokenRef = (0, import_react.useRef)("");
	const pendingConsumedRef = (0, import_react.useRef)(false);
	const currentTask = tasks.find((t) => t.id === selectedTaskId) || tasks[0] || null;
	const orbState = continuousVoiceActive ? "LISTENING" : currentTask ? currentTask.state : "IDLE";
	const upsertTask = (0, import_react.useCallback)((incoming) => {
		setTasks((prev) => {
			const idx = prev.findIndex((item) => item.id === incoming.id);
			if (idx >= 0) {
				const copy = [...prev];
				copy[idx] = incoming;
				return copy;
			}
			return [incoming, ...prev].slice(0, 30);
		});
		setSelectedTaskId(incoming.id);
	}, []);
	const loadBootstrap = (0, import_react.useCallback)(async () => {
		try {
			const data = await skydiveClient.bootstrap();
			setSettings(data.settings);
			setRunMode(data.settings.defaultMode);
			setCompanions(data.companions);
			setActiveCompanionConnected(data.activeCompanionConnected);
			setLatestScreenshot(data.latestScreenshot);
			setTasks(data.tasks);
			if (data.tasks.length > 0) setSelectedTaskId((prev) => prev || data.tasks[0].id);
			setAuditLogs(data.auditLogs);
			setPairing(data.pairing);
			if (data.availableModels.length > 0) setAvailableModels(data.availableModels);
			setStatusError(null);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Unable to connect to FAIZA SKYDIVE.");
		}
	}, []);
	(0, import_react.useEffect)(() => {
		loadBootstrap();
	}, [loadBootstrap]);
	(0, import_react.useEffect)(() => {
		let closed = false;
		let ws = null;
		let reconnectTimer = null;
		const connect = async () => {
			try {
				const url = await getSkydiveWsUrl();
				if (closed) return;
				ws = new WebSocket(url);
				ws.onopen = () => {
					if (!closed) setWsConnected(true);
				};
				ws.onmessage = (event) => {
					try {
						const msg = JSON.parse(String(event.data));
						if (msg.type === "snapshot" && msg.payload && typeof msg.payload === "object") {
							const snap = msg.payload;
							if (snap.settings) setSettings(snap.settings);
							if (snap.companions) setCompanions(snap.companions);
							if (typeof snap.activeCompanionConnected === "boolean") setActiveCompanionConnected(snap.activeCompanionConnected);
							if (snap.latestScreenshot !== void 0) setLatestScreenshot(snap.latestScreenshot);
							if (Array.isArray(snap.tasks)) setTasks(snap.tasks);
						} else if (msg.type === "companion_status" && msg.payload && typeof msg.payload === "object") {
							const p = msg.payload;
							setCompanions(p.companions);
							setActiveCompanionConnected(p.activeCompanionConnected);
						} else if (msg.type === "screenshot" && msg.payload) setLatestScreenshot(msg.payload);
						else if (msg.type === "task_update" && msg.payload) upsertTask(msg.payload);
						else if (msg.type === "emergency_stop") setStatusError("Emergency stop triggered (Esc ×2). All actions halted.");
					} catch {}
				};
				ws.onclose = () => {
					setWsConnected(false);
					if (!closed) reconnectTimer = window.setTimeout(() => void connect(), 3e3);
				};
			} catch {
				setWsConnected(false);
			}
		};
		connect();
		return () => {
			closed = true;
			if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
			try {
				ws?.close();
			} catch {}
		};
	}, [upsertTask]);
	(0, import_react.useEffect)(() => {
		const onKeyDown = (e) => {
			if (e.key !== "Escape") return;
			const now = Date.now();
			if (now - lastEscTimeRef.current < 650) {
				lastEscTimeRef.current = 0;
				skydiveClient.emergencyStop().catch(() => void 0);
			} else lastEscTimeRef.current = now;
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);
	const handleRunTask = (0, import_react.useCallback)(async (rawPrompt, overrideMode) => {
		const prompt = (rawPrompt ?? promptInput).trim();
		if (!prompt) return;
		setSubmitting(true);
		setStatusError(null);
		try {
			const task = await skydiveClient.runTask({
				prompt,
				mode: overrideMode || runMode
			});
			upsertTask(task);
			if (!rawPrompt) setPromptInput("");
			if (settings.speakProgress && task.state !== "ERROR") {
				const phrase = `Okay, FAIZA SKYDIVE is starting in ${task.mode} mode.`;
				if (lastSpokenRef.current !== phrase) {
					lastSpokenRef.current = phrase;
					speakText(phrase);
				}
			}
			const boot = await skydiveClient.bootstrap().catch(() => null);
			if (boot) setAuditLogs(boot.auditLogs);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Failed to start Skydive task.");
		} finally {
			setSubmitting(false);
		}
	}, [
		promptInput,
		runMode,
		settings.speakProgress,
		speakText,
		upsertTask
	]);
	(0, import_react.useEffect)(() => {
		if (!pendingConsumedRef.current) {
			pendingConsumedRef.current = true;
			try {
				const pending = window.sessionStorage.getItem("faiza_pending_skydive_prompt_v1");
				if (pending) {
					window.sessionStorage.removeItem("faiza_pending_skydive_prompt_v1");
					handleRunTask(pending);
				}
			} catch {}
		}
		const onTrigger = (ev) => {
			const detail = ev.detail;
			if (detail && detail.trim()) handleRunTask(detail.trim());
		};
		window.addEventListener("faiza:run-skydive", onTrigger);
		return () => window.removeEventListener("faiza:run-skydive", onTrigger);
	}, [handleRunTask]);
	const handleUpdateSettings = async (patch) => {
		setSavingSettings(true);
		try {
			const next = await skydiveClient.saveSettings(patch);
			setSettings(next);
			if (patch.defaultMode) setRunMode(patch.defaultMode);
			setStatusError(null);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Could not save settings.");
		} finally {
			setSavingSettings(false);
		}
	};
	const handleStartPairing = async () => {
		setPairingLoading(true);
		try {
			const created = await skydiveClient.startPairing();
			setPairing(created);
			setStatusError(null);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Could not create pairing code.");
		} finally {
			setPairingLoading(false);
		}
	};
	const handleRevokeCompanion = async (id) => {
		try {
			await skydiveClient.revokeCompanion(id);
			setCompanions((prev) => prev.filter((c) => c.id !== id));
			setActiveCompanionConnected((prev) => {
				const remaining = companions.filter((c) => c.id !== id);
				return prev && remaining.some((c) => c.connected);
			});
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Could not revoke companion.");
		}
	};
	const handleControl = async (action) => {
		try {
			if (action === "emergency_stop" || !currentTask) await skydiveClient.emergencyStop();
			else {
				const updated = await skydiveClient.controlTask(currentTask.id, action);
				if (updated) upsertTask(updated);
			}
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Control request failed.");
		}
	};
	const handleConfirm = async (approved) => {
		if (!currentTask) return;
		try {
			await skydiveClient.confirmAction(currentTask.id, approved);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Could not submit confirmation.");
		}
	};
	const handleClearAudit = async () => {
		try {
			await skydiveClient.clearAuditLogs();
			setAuditLogs([]);
		} catch (err) {
			setStatusError(err instanceof Error ? err.message : "Could not clear audit logs.");
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 h-full min-h-0 w-full faiza-mobile-scroll bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_45%),linear-gradient(180deg,_#030712_0%,_#020617_100%)] text-slate-100 p-3.5 sm:p-6 pb-[max(6rem,env(safe-area-inset-bottom))]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-7xl mx-auto space-y-5",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 pb-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setActivePage("hud"),
							className: "p-2 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white hover:border-cyan-500/40 transition-colors",
							"aria-label": "Back to Home HUD",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-4 h-4" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "text-lg sm:text-xl font-semibold tracking-tight text-white",
								children: "FAIZA SKYDIVE"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-mono uppercase tracking-[0.16em] px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/10 text-cyan-200",
								children: "Open Skydive Bridge"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-400",
							children: "Autonomous desktop agent powered by the Open Skydive protocol & 4-layer Safety Gate"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-[11px] font-mono",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `px-2.5 py-1 rounded border ${wsConnected ? "border-cyan-500/35 bg-cyan-500/10 text-cyan-200" : "border-slate-700 bg-slate-900 text-slate-400"}`,
							children: wsConnected ? "Bridge Live" : "Reconnecting"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `px-2.5 py-1 rounded border ${activeCompanionConnected ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-amber-500/35 bg-amber-500/10 text-amber-200"}`,
							children: activeCompanionConnected ? "Desktop Paired" : "No Desktop Connected"
						})]
					})]
				}),
				statusError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: statusError }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setStatusError(null),
						className: "text-[11px] underline text-rose-100 shrink-0",
						children: "Dismiss"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 rounded-xl border border-cyan-500/25 bg-slate-950/75 backdrop-blur-md p-5 flex flex-col items-center justify-center gap-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkydiveOrb, {
								state: orbState,
								connected: activeCompanionConnected,
								onClick: () => {
									toggleContinuousVoice();
								}
							}),
							continuousVoiceActive && liveUserTranscript && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] font-mono text-cyan-200/90 text-center max-w-full truncate",
								children: [
									"“",
									liveUserTranscript,
									"”"
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								onSubmit: (e) => {
									e.preventDefault();
									handleRunTask();
								},
								className: "w-full space-y-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-slate-900/90 px-3 py-2 focus-within:border-cyan-400",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: promptInput,
											onChange: (e) => setPromptInput(e.target.value),
											placeholder: "Ask FAIZA SKYDIVE (e.g., \"Open YouTube and search CID\")",
											className: "flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												toggleContinuousVoice();
											},
											title: "Voice command (English / Bangla / Banglish)",
											className: `p-1.5 rounded-lg transition-colors ${continuousVoiceActive ? "bg-cyan-500/25 text-cyan-100" : "text-cyan-300 hover:bg-cyan-500/15"}`,
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-4 h-4" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "submit",
											disabled: submitting || !promptInput.trim(),
											className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), "Run"]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex flex-wrap gap-1.5",
										children: [
											"dry-run",
											"guide",
											"background",
											"drive"
										].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setRunMode(m),
											className: `px-2 py-0.5 rounded text-[10px] font-mono uppercase border transition-colors ${runMode === m ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-100" : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"}`,
											children: m
										}, m))
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] text-slate-500",
										children: runMode === "drive" && !activeCompanionConnected ? "Drive requires online companion" : "Safety Gate Active"
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-full flex flex-wrap gap-1.5 pt-1",
								children: QUICK_PROMPTS.map((q) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setPromptInput(q),
									className: "text-[10px] px-2 py-1 rounded border border-slate-800 bg-slate-900/60 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-2.5 h-2.5 inline mr-1 text-cyan-400" }), q]
								}, q))
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "lg:col-span-7 flex flex-col gap-5",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkydiveActionLog, {
							task: currentTask,
							onControl: (action) => void handleControl(action),
							onConfirm: (approved) => void handleConfirm(approved)
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-1 lg:grid-cols-3 gap-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkydiveScreenPreview, {
							screenshot: latestScreenshot,
							settings,
							connected: activeCompanionConnected,
							onToggleSetting: (key, value) => void handleUpdateSettings({ [key]: value })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkydiveCompanionPanel, {
							companions,
							pairing,
							activeCompanionConnected,
							onStartPairing: handleStartPairing,
							onRevokeCompanion: handleRevokeCompanion,
							loading: pairingLoading
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SkydiveSettingsPanel, {
							settings,
							availableModels,
							onUpdate: (patch) => void handleUpdateSettings(patch),
							saving: savingSettings
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 space-y-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setBottomTab("history"),
								className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${bottomTab === "history" ? "bg-cyan-500/15 border border-cyan-400/40 text-cyan-100" : "text-slate-400 hover:text-white"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-3.5 h-3.5" }),
									" Task History (",
									tasks.length,
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setBottomTab("audit"),
								className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${bottomTab === "audit" ? "bg-cyan-500/15 border border-cyan-400/40 text-cyan-100" : "text-slate-400 hover:text-white"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-3.5 h-3.5" }),
									" Security Audit (",
									auditLogs.length,
									")"
								]
							})]
						}), bottomTab === "audit" && auditLogs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void handleClearAudit(),
							className: "inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-300",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3 h-3" }), " Clear Audit Log"]
						})]
					}), bottomTab === "history" ? tasks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 py-4 text-center",
						children: "No Skydive tasks run yet."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "divide-y divide-slate-800/70 max-h-64 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]",
						children: tasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSelectedTaskId(t.id),
							className: `w-full text-left py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-900/70 transition-colors ${currentTask?.id === t.id ? "bg-cyan-500/5" : ""}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-white truncate",
									children: t.prompt
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "text-[10px] text-slate-500 font-mono mt-0.5",
									children: [
										t.mode.toUpperCase(),
										" · ",
										t.platform,
										" · ",
										t.steps.length,
										" steps ·",
										" ",
										new Date(t.createdAt).toLocaleString()
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-mono uppercase px-2 py-0.5 rounded border border-slate-700 text-slate-300 shrink-0",
								children: t.state
							})]
						}, t.id))
					}) : auditLogs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 py-4 text-center",
						children: "No security audit events recorded yet."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "divide-y divide-slate-800/70 max-h-64 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]",
						children: auditLogs.map((log) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-2 px-2 flex items-start justify-between gap-3 text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[10px] text-cyan-300 mr-2",
									children: log.action
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-200",
									children: log.summary
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-mono text-slate-500 shrink-0",
								children: new Date(log.timestamp).toLocaleTimeString()
							})]
						}, log.id))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
					className: "text-[10px] text-slate-500 text-center pt-1",
					children: ["Open Skydive integration preserves original MIT License — © 2026 Freefall contributors & Open Skydive contributors. Authenticated MCP bridge: ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "/api/skydive/mcp" })]
				})
			]
		})
	});
};
export { SkydiveModePage };
