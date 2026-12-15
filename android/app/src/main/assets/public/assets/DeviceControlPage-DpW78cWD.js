import { F as resolveApiUrl, I as resolveWsUrl, O as apiClient, W as __toESM, a as require_jsx_runtime, g as isNativeAndroidControlSupported, h as executeNativeMobileCommand, i as useFaiza, p as AutomationPermissionManager, t as createLucideIcon, v as readNativeDeviceStatus, z as require_react } from "./createLucideIcon-C-F5_gO0.js";
import { $ as Plus, A as Volume2, B as Sparkles, F as Trash2, Ft as Cpu, G as ShieldAlert, Ht as ChevronUp, I as Terminal, It as Copy, K as Settings, Mt as Download, N as TriangleAlert, U as Shield, Ut as ChevronDown, V as Smartphone, Vt as CircleCheck, W as ShieldCheck, Wt as Check, Yt as Bot, Z as RefreshCw, Zt as Bell, bt as Layers, et as Play, k as VolumeX, ot as OctagonAlert, q as Send, xt as House } from "./index-BuE_WB2o.js";
import { n as ArrowDown, t as ArrowUp } from "./arrow-up-Ddw7yYJ0.js";
import { t as ArrowLeft } from "./arrow-left-D671-tRZ.js";
import { t as BatteryCharging } from "./battery-charging-PSK9eFko.js";
import { t as Laptop } from "./laptop-DC37AalE.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Flashlight = createLucideIcon("flashlight", [
	["path", {
		d: "M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z",
		key: "1orkel"
	}],
	["line", {
		x1: "6",
		x2: "18",
		y1: "6",
		y2: "6",
		key: "1z11jq"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "12",
		y2: "12",
		key: "1f4yc1"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ListChecks = createLucideIcon("list-checks", [
	["path", {
		d: "M13 5h8",
		key: "a7qcls"
	}],
	["path", {
		d: "M13 12h8",
		key: "h98zly"
	}],
	["path", {
		d: "M13 19h8",
		key: "c3s6r1"
	}],
	["path", {
		d: "m3 17 2 2 4-4",
		key: "1jhpwq"
	}],
	["path", {
		d: "m3 7 2 2 4-4",
		key: "1obspn"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Wifi = createLucideIcon("wifi", [
	["path", {
		d: "M12 20h.01",
		key: "zekei9"
	}],
	["path", {
		d: "M2 8.82a15 15 0 0 1 20 0",
		key: "dnpr2z"
	}],
	["path", {
		d: "M5 12.859a10 10 0 0 1 14 0",
		key: "1x1e6c"
	}],
	["path", {
		d: "M8.5 16.429a5 5 0 0 1 7 0",
		key: "1bycff"
	}]
]);
// src/pages/DeviceControl/DeviceControlPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var STEP_ACTION_OPTIONS = [
	{
		value: "browser_search",
		label: "Browser Search (Web Grounding)"
	},
	{
		value: "browser_open_url",
		label: "Browser Open URL"
	},
	{
		value: "browser_scroll_down",
		label: "Browser Scroll Down"
	},
	{
		value: "browser_scroll_up",
		label: "Browser Scroll Up"
	},
	{
		value: "browser_new_tab",
		label: "Browser Open New Tab"
	},
	{
		value: "request_screen_analysis",
		label: "Analyze Active Screen"
	},
	{
		value: "mobile_open_app",
		label: "Android: Open Mobile App"
	},
	{
		value: "mobile_open_settings",
		label: "Android: Open System Setting"
	},
	{
		value: "mobile_global_action",
		label: "Android: Home / Back / Notifications"
	},
	{
		value: "mobile_swipe",
		label: "Android: Swipe Up / Down"
	},
	{
		value: "mobile_volume",
		label: "Android: Volume Up / Down / Mute"
	},
	{
		value: "mobile_flashlight",
		label: "Android: Toggle Flashlight (on/off)"
	},
	{
		value: "agent_type_text",
		label: "Companion Agent: Type Text"
	},
	{
		value: "agent_key_press",
		label: "Companion Agent: Key Press"
	},
	{
		value: "agent_launch_app",
		label: "Companion Agent: Launch App"
	}
];
var DeviceControlPage = () => {
	const { devicePermissions, deviceConnections, automationTasks, actionLogs, refreshDeviceControlState, emergencyStopAll, executeClientAction, runDeviceCommand, setActivePage } = useFaiza();
	const [busyKey, setBusyKey] = (0, import_react.useState)(null);
	const [statusMessage, setStatusMessage] = (0, import_react.useState)(null);
	const [errorMessage, setErrorMessage] = (0, import_react.useState)(null);
	const nativeMobileReady = isNativeAndroidControlSupported();
	const [androidStatus, setAndroidStatus] = (0, import_react.useState)(() => readNativeDeviceStatus());
	const [nativePermissions, setNativePermissions] = (0, import_react.useState)(null);
	const [permBusyKey, setPermBusyKey] = (0, import_react.useState)(null);
	const [nlCommand, setNlCommand] = (0, import_react.useState)("");
	const [customAppQuery, setCustomAppQuery] = (0, import_react.useState)("");
	const [tapCoords, setTapCoords] = (0, import_react.useState)("50,50");
	const [phoneAgentConnected, setPhoneAgentConnected] = (0, import_react.useState)(false);
	const phoneAgentWsRef = (0, import_react.useRef)(null);
	const [apkInfo, setApkInfo] = (0, import_react.useState)(null);
	const [showApkTroubleshooter, setShowApkTroubleshooter] = (0, import_react.useState)(false);
	const [agentName, setAgentName] = (0, import_react.useState)("");
	const [agentPlatform, setAgentPlatform] = (0, import_react.useState)(nativeMobileReady ? "ANDROID" : "WINDOWS");
	const [issuedPairing, setIssuedPairing] = (0, import_react.useState)(null);
	const [copiedToken, setCopiedToken] = (0, import_react.useState)(false);
	const [showBlueprint, setShowBlueprint] = (0, import_react.useState)(false);
	const [taskTitle, setTaskTitle] = (0, import_react.useState)("");
	const [taskGoal, setTaskGoal] = (0, import_react.useState)("");
	const [stepsDraft, setStepsDraft] = (0, import_react.useState)([{
		actionType: "browser_open_url",
		target: "https://en.wikipedia.org/wiki/Artificial_intelligence"
	}]);
	const refreshNativePermissions = async () => {
		try {
			const detailed = await AutomationPermissionManager.getDetailedList();
			setNativePermissions({
				isNativeAndroid: detailed.isNativeAndroid,
				items: detailed.items
			});
		} catch {}
	};
	(0, import_react.useEffect)(() => {
		refreshDeviceControlState();
		refreshNativePermissions();
		if (nativeMobileReady) setAndroidStatus(readNativeDeviceStatus());
		fetch(resolveApiUrl("/api/apk/info")).then((r) => r.ok ? r.json() : null).then((data) => {
			if (data?.available) setApkInfo(data);
		}).catch(() => void 0);
		const onFocusOrVisible = () => {
			if (document.visibilityState === "visible") {
				refreshNativePermissions();
				if (nativeMobileReady) setAndroidStatus(readNativeDeviceStatus());
			}
		};
		const onNativeScreenStatus = () => {
			refreshNativePermissions();
			if (nativeMobileReady) setAndroidStatus(readNativeDeviceStatus());
		};
		window.addEventListener("focus", onFocusOrVisible);
		window.addEventListener("faiza-native-screen-status", onNativeScreenStatus);
		document.addEventListener("visibilitychange", onFocusOrVisible);
		return () => {
			window.removeEventListener("focus", onFocusOrVisible);
			window.removeEventListener("faiza-native-screen-status", onNativeScreenStatus);
			document.removeEventListener("visibilitychange", onFocusOrVisible);
		};
	}, [nativeMobileReady, refreshDeviceControlState]);
	(0, import_react.useEffect)(() => {
		return () => {
			if (phoneAgentWsRef.current) {
				try {
					phoneAgentWsRef.current.close();
				} catch {}
				phoneAgentWsRef.current = null;
			}
		};
	}, []);
	const refreshAndroidTelemetry = () => {
		const fresh = readNativeDeviceStatus();
		setAndroidStatus(fresh);
		refreshNativePermissions();
	};
	const handleRequestNativePermission = async (item) => {
		setPermBusyKey(item.key);
		setErrorMessage(null);
		try {
			const res = await AutomationPermissionManager.ensurePermission(item.key);
			if (res.granted) setStatusMessage(`${item.title}: Granted and ready.`);
			else setStatusMessage(res.explanation);
			await refreshNativePermissions();
			refreshAndroidTelemetry();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to request permission.");
		} finally {
			setPermBusyKey(null);
		}
	};
	const handleRunNaturalLanguageCommand = async (cmdText) => {
		const text = (cmdText ?? nlCommand).trim();
		if (!text) return;
		setErrorMessage(null);
		setStatusMessage(null);
		if (!cmdText) setNlCommand("");
		await runDeviceCommand(text, { speakFeedback: false });
	};
	const runMobileQuickAction = (action, target, value) => {
		setErrorMessage(null);
		const result = executeNativeMobileCommand({
			action,
			target,
			value
		});
		if (result.executed) setStatusMessage(result.message);
		else setErrorMessage(result.message);
		setTimeout(refreshAndroidTelemetry, 350);
	};
	const handleConnectThisPhoneAgent = async () => {
		setBusyKey("connect_phone_agent");
		setErrorMessage(null);
		try {
			if (phoneAgentWsRef.current && phoneAgentWsRef.current.readyState === WebSocket.OPEN) {
				phoneAgentWsRef.current.close();
				phoneAgentWsRef.current = null;
				setPhoneAgentConnected(false);
				setStatusMessage("Disconnected this Android device from remote Companion WS.");
				await refreshDeviceControlState();
				return;
			}
			const label = androidStatus?.model ? `Android (${androidStatus.model})` : "FAIZA Mobile Phone";
			const paired = await apiClient.pairNativeAgent({
				name: label,
				platform: "ANDROID"
			});
			const wsUrl = resolveWsUrl(`/ws/agent?deviceId=${encodeURIComponent(paired.device.id)}&token=${encodeURIComponent(paired.pairingToken)}`);
			const ws = new WebSocket(wsUrl);
			phoneAgentWsRef.current = ws;
			ws.onopen = () => {
				setPhoneAgentConnected(true);
				setStatusMessage(`Connected "${label}" as an active Online Android Companion Agent.`);
				refreshDeviceControlState();
			};
			ws.onmessage = (event) => {
				try {
					const msg = JSON.parse(String(event.data || "{}"));
					if (msg.type === "emergency_stop") {
						setStatusMessage("Emergency stop received by Android Companion Agent.");
						return;
					}
					if (msg.type === "execute_action" && msg.action) {
						const act = msg.action.replace(/^mobile_/, "");
						executeNativeMobileCommand({
							action: act,
							target: msg.target,
							value: typeof msg.payload?.value === "string" ? msg.payload.value : void 0
						});
					}
				} catch {}
			};
			ws.onclose = () => {
				setPhoneAgentConnected(false);
				phoneAgentWsRef.current = null;
				refreshDeviceControlState();
			};
			ws.onerror = () => {
				setErrorMessage("Could not connect Android Companion WebSocket.");
				setPhoneAgentConnected(false);
			};
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to connect phone agent.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleTogglePermission = async (key, patch) => {
		setBusyKey(key);
		setErrorMessage(null);
		try {
			await apiClient.updateDevicePermission(key, patch);
			await refreshDeviceControlState();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to update permission.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleEnableMobileBundle = async () => {
		setBusyKey("enable_mobile_bundle");
		setErrorMessage(null);
		try {
			await Promise.all([
				"screen_viewing",
				"screen_analysis",
				"app_launching",
				"device_automation",
				"text_input"
			].map((k) => apiClient.updateDevicePermission(k, { granted: true })));
			await refreshDeviceControlState();
			setStatusMessage("Enabled Screen Vision, App Launching, and Mobile Automation permissions.");
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to enable permissions.");
		} finally {
			setBusyKey(null);
		}
	};
	const handlePairAgent = async (e) => {
		e.preventDefault();
		if (!agentName.trim()) return;
		setBusyKey("pair");
		setErrorMessage(null);
		try {
			const res = await apiClient.pairNativeAgent({
				name: agentName.trim(),
				platform: agentPlatform
			});
			setIssuedPairing({
				deviceId: res.device.id,
				name: res.device.name,
				token: res.pairingToken
			});
			setAgentName("");
			await refreshDeviceControlState();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to pair companion agent.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleRevokeDevice = async (id) => {
		setBusyKey(id);
		try {
			await apiClient.revokeDeviceConnection(id);
			await refreshDeviceControlState();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to revoke device.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleCreateTask = async (e) => {
		e.preventDefault();
		if (!taskTitle.trim() || !taskGoal.trim() || stepsDraft.length === 0) return;
		setBusyKey("create_task");
		setErrorMessage(null);
		try {
			const res = await apiClient.createAutomationTask({
				title: taskTitle.trim(),
				goal: taskGoal.trim(),
				steps: stepsDraft.map((s) => ({
					actionType: s.actionType,
					target: s.target.trim()
				}))
			});
			setTaskTitle("");
			setTaskGoal("");
			setStatusMessage(`Task "${res.task.title}" planned and queued.`);
			await refreshDeviceControlState();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Failed to create task.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleRunPresetBrowserFlow = async () => {
		setBusyKey("preset");
		setErrorMessage(null);
		try {
			const created = await apiClient.createAutomationTask({
				title: "AI Research Quick Navigation",
				goal: "Open Wikipedia AI overview inside FAIZA Browser and scroll down cleanly.",
				steps: [{
					actionType: "browser_open_url",
					target: "https://en.wikipedia.org/wiki/Artificial_intelligence"
				}, {
					actionType: "browser_scroll_down",
					target: "reader-viewport"
				}]
			});
			const exec = await apiClient.executeAutomationTask(created.task.id, false);
			exec.clientActions.forEach((act) => executeClientAction(act));
			setStatusMessage(exec.blockedReason || `Executed preset workflow (${exec.task.status}).`);
			await refreshDeviceControlState();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Preset execution failed.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleExecuteTask = async (id, confirmed) => {
		setBusyKey(id);
		setErrorMessage(null);
		setStatusMessage(null);
		try {
			const res = await apiClient.executeAutomationTask(id, confirmed);
			res.clientActions.forEach((act) => executeClientAction(act));
			if (res.blockedReason) setStatusMessage(res.blockedReason);
			else setStatusMessage(`Task finished with status: ${res.task.status}`);
			await refreshDeviceControlState();
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : "Task execution failed.");
		} finally {
			setBusyKey(null);
		}
	};
	const wsOrigin = typeof window !== "undefined" ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}` : "wss://your-faiza-host";
	const copyText = async (text) => {
		try {
			await navigator.clipboard.writeText(text);
			setCopiedToken(true);
			setTimeout(() => setCopiedToken(false), 1800);
		} catch {}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-6xl mx-auto space-y-6",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col lg:flex-row lg:items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5 max-w-3xl",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-5 h-5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "font-display text-xl sm:text-2xl font-semibold",
								children: "Device & Mobile Control Center"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs sm:text-sm text-slate-600 dark:text-[#9AA8C7] leading-relaxed",
							children: [
								"Manage Android mobile hardware & Accessibility controls inside the FAIZA APK, control the Inbuilt Browser directly, or pair a verified remote Windows/Android Companion Agent over ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
									className: "font-mono text-[#77DDF7]",
									children: "/ws/agent"
								}),
								"."
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setActivePage("mobile-control"),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#B78CFF]/45 bg-[#B78CFF]/10 text-[#C4A5FF] text-xs font-semibold hover:bg-[#B78CFF]/20",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Voice, Keyboard & Floating Orb" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busyKey === "enable_mobile_bundle",
								onClick: () => void handleEnableMobileBundle(),
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#77DDF7] text-xs font-semibold hover:bg-[#77DDF7]/20",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Enable Mobile & Vision Permissions" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									refreshDeviceControlState();
									refreshAndroidTelemetry();
								},
								className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Refresh" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void emergencyStopAll("User pressed Emergency Stop"),
								className: "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 shadow-lg",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OctagonAlert, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Emergency Stop All" })]
							})
						]
					})]
				}),
				(statusMessage || errorMessage) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: `p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${errorMessage ? "border-rose-500/45 bg-rose-500/10 text-rose-700 dark:text-rose-300" : "border-[#77DDF7]/45 bg-[#77DDF7]/10 text-slate-800 dark:text-[#77DDF7]"}`,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: errorMessage || statusMessage }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => {
							setErrorMessage(null);
							setStatusMessage(null);
						},
						className: "underline shrink-0",
						children: "Dismiss"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-2xl border border-[#77DDF7]/35 bg-white dark:bg-[#0B1020] space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-2",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-display text-base font-semibold",
										children: "Autonomous Android UI Agent (English · Bangla · Banglish)"
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: "Command FAIZA to open apps, read screens, search contacts on-device, fill WhatsApp drafts (with pre-send confirmation), run YouTube searches, or calculate."
								})]
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => {
								e.preventDefault();
								handleRunNaturalLanguageCommand();
							},
							className: "flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: nlCommand,
								onChange: (e) => setNlCommand(e.target.value),
								placeholder: "Try: \"WhatsApp e Ujjal ke Hi bolo\" or \"Open calculator and calculate 150 * 25\"...",
								className: "flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !nlCommand.trim(),
								className: "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] disabled:opacity-45 whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Run Agent Task" })]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap gap-2",
							children: [
								"Open WhatsApp",
								"WhatsApp e Ujjal ke Hi bolo",
								"উজ্জ্বলকে WhatsApp-এ Hi পাঠিয়ে দাও",
								"Open YouTube and search for trading tutorials",
								"Open calculator and calculate 150 multiplied by 25",
								"এই স্ক্রিনটা দেখে আমাকে বুঝিয়ে বলো"
							].map((sample) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void handleRunNaturalLanguageCommand(sample),
								className: "px-2.5 py-1.5 rounded-lg text-[11px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#070911] hover:border-[#77DDF7]/60 text-left transition-colors",
								children: sample
							}, sample))
						})
					]
				}),
				nativePermissions && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-[#77DDF7]" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-base font-semibold",
											children: "Android Native Permissions Center"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `font-mono text-[10px] px-2 py-0.5 rounded border ${nativePermissions.isNativeAndroid ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border-amber-500/40 bg-amber-500/10 text-amber-400"}`,
											children: nativePermissions.isNativeAndroid ? "NATIVE ANDROID APK" : "BROWSER PREVIEW"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: nativePermissions.isNativeAndroid ? "Grant these on-device Android capabilities when needed. Contacts are never uploaded in bulk; Accessibility acts only on tasks you trigger." : `Running inside a web browser sandbox. Install ${apkInfo?.filename || "faiza-ai-release.apk"} on Android to grant native Accessibility, Contacts, and Screen Capture permissions.`
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [
									!nativePermissions.isNativeAndroid && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
										href: resolveApiUrl("/api/apk/download"),
										download: apkInfo?.filename || "faiza-ai-release.apk",
										className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17112A] border border-[#77DDF7]/50 text-[#77DDF7] text-xs font-semibold hover:border-[#77DDF7]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Download Release APK", apkInfo ? ` (v${apkInfo.versionName})` : ""] })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setShowApkTroubleshooter((v) => !v),
										className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-3.5 h-3.5 text-amber-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "APK Install Guide" }),
											showApkTroubleshooter ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3.5 h-3.5" })
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => void refreshNativePermissions(),
										className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Refresh Status" })]
									})
								]
							})]
						}),
						(!nativePermissions.isNativeAndroid || showApkTroubleshooter) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl border border-[#77DDF7]/25 bg-slate-50 dark:bg-[#070911] space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: "/assets/aistudio/file_00000000289c8211bafe6406d72f496c_bf21b3ee.png",
												alt: "FAIZA AI App Icon",
												className: "w-8 h-8 rounded-lg object-cover border border-[#B78CFF]/40 shrink-0"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-400 shrink-0" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-semibold",
												children: "Android APK Release Verification & Install Troubleshooter"
											})
										]
									}), apkInfo && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2 font-mono text-[10px]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
											children: [
												apkInfo.buildType.toUpperCase(),
												" · SIGNED (",
												apkInfo.signingSchemes.join("+").toUpperCase(),
												")"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2 py-0.5 rounded border border-slate-300 dark:border-white/15 text-slate-500 dark:text-[#9AA8C7] tabular-nums",
											children: [
												"v",
												apkInfo.versionName,
												" (",
												apkInfo.versionCode,
												") · ",
												(apkInfo.sizeBytes / 1048576).toFixed(2),
												" MB"
											]
										})]
									})]
								}),
								apkInfo && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10px] text-slate-600 dark:text-[#8E9BB2]",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] truncate",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-400",
											children: "APK SHA-256: "
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[#77DDF7]",
											children: apkInfo.sha256
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] truncate",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-slate-400",
											children: "CERT SHA-256: "
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-emerald-400",
											children: apkInfo.certSha256
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-slate-600 dark:text-[#9AA8C7]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B1020]/70 space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-semibold text-slate-800 dark:text-[#EAF0FA]",
												children: "1. Fix “App not installed”"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "leading-snug",
												children: [
													"If an older FAIZA test build is already installed, uninstall it once before installing v",
													apkInfo?.versionName || "2.2",
													". Future releases keep this same persistent signing key."
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B1020]/70 space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-semibold text-slate-800 dark:text-[#EAF0FA]",
												children: "2. Play Protect / Unknown Apps"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "leading-snug",
												children: [
													"Allow “Install unknown apps” for Chrome/Files. If Play Protect asks during direct sideload, tap ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "More details → Install anyway" }),
													"."
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B1020]/70 space-y-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-semibold text-slate-800 dark:text-[#EAF0FA]",
												children: "3. Android 13+ Accessibility"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "leading-snug",
												children: [
													"If Accessibility is greyed out after sideload, open ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Settings → Apps → FAIZA AI → ⋮ → Allow restricted settings" }),
													"."
												]
											})]
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3",
							children: nativePermissions.items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] flex flex-col justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1.5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs font-semibold",
												children: item.title
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded border ${item.granted ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : item.optional ? "border-slate-400/30 bg-slate-500/10 text-slate-400" : "border-amber-500/40 bg-amber-500/10 text-amber-400"}`,
												children: item.granted ? "ACTIVE" : item.optional ? "OPTIONAL" : "SETUP NEEDED"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] leading-snug",
											children: item.explanation
										}),
										!item.granted && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[10px] font-mono text-[#77DDF7]/90 leading-snug",
											children: item.howToEnable
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: permBusyKey === item.key || !nativePermissions.isNativeAndroid,
									onClick: () => void handleRequestNativePermission(item),
									className: `w-full py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${item.granted ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400" : "border-[#77DDF7]/45 bg-[#17112A] text-[#EAF0FA] hover:border-[#77DDF7]"} disabled:opacity-50`,
									children: permBusyKey === item.key ? "Requesting..." : item.granted ? item.buttonLabel : nativePermissions.isNativeAndroid ? item.buttonLabel : "Available in Android APK"
								})]
							}, item.key))
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col md:flex-row md:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-4 h-4 text-[#77DDF7]" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-base font-semibold",
											children: "Mobile & Android Control Deck"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `font-mono text-[10px] px-2 py-0.5 rounded border ${nativeMobileReady ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border-amber-500/40 bg-amber-500/10 text-amber-400"}`,
											children: nativeMobileReady ? "APK BRIDGE ACTIVE" : "WEB SANDBOX"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
									children: nativeMobileReady ? "Running natively on Android: launch apps, adjust volume, toggle flashlight, open system settings, or enable FAIZA Accessibility Service for cross-app gestures." : "Install & open the signed FAIZA Android Release APK (faiza-ai-release.apk) for direct phone hardware & Accessibility control, or pair your Android phone below."
								})]
							}), nativeMobileReady && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => runMobileQuickAction("open_settings", "accessibility"),
									className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${androidStatus?.accessibilityEnabled ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" : "border-amber-400/50 bg-amber-500/15 text-amber-300"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: androidStatus?.accessibilityEnabled ? "Accessibility: ENABLED" : "Enable Accessibility Service" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: busyKey === "connect_phone_agent",
									onClick: () => void handleConnectThisPhoneAgent(),
									className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${phoneAgentConnected ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300" : "border-[#B78CFF]/50 bg-[#17112A] text-[#EAF0FA]"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wifi, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: phoneAgentConnected ? "Phone Agent: ONLINE" : "Connect Phone as Online Agent" })]
								})]
							})]
						}),
						androidStatus && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-slate-400",
											children: "DEVICE"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-semibold truncate mt-0.5",
											children: androidStatus.model
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500",
											children: androidStatus.osVersion
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-slate-400",
											children: "BATTERY"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs font-semibold flex items-center gap-1 mt-0.5 tabular-nums",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BatteryCharging, { className: "w-3.5 h-3.5 text-emerald-400" }),
												androidStatus.batteryPct,
												"%"
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500",
											children: androidStatus.isCharging ? "Charging" : "On Battery"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-slate-400",
											children: "NETWORK"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-semibold mt-0.5",
											children: androidStatus.networkType
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500",
											children: androidStatus.networkConnected ? "Connected" : "Offline"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-slate-400",
											children: "ACCESSIBILITY"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: `text-xs font-semibold mt-0.5 ${androidStatus.accessibilityEnabled ? "text-emerald-400" : "text-amber-400"}`,
											children: androidStatus.accessibilityEnabled ? "Active" : "Permission Needed"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[11px] text-slate-500",
											children: "Tap / Scroll / Home / Back"
										})
									]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 lg:grid-cols-2 gap-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-[11px] text-[#77DDF7]",
										children: "SYSTEM, VOLUME & ACCESSIBILITY CONTROLS"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap gap-2",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("global_action", "home"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(House, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Home" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("global_action", "back"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Back" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("global_action", "recents"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-3.5 h-3.5 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Recents" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("global_action", "notifications"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "w-3.5 h-3.5 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Notifications" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("swipe", "down"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDown, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Scroll Down" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("swipe", "up"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUp, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Scroll Up" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("volume", "up"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3.5 h-3.5 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Vol +" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("volume", "down"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Vol -" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("volume", "mute"),
												className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "w-3.5 h-3.5 text-rose-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mute" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => runMobileQuickAction("flashlight", androidStatus?.torchOn ? "off" : "on"),
												className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border ${androidStatus?.torchOn ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-slate-200 dark:border-white/15 hover:border-amber-400"}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flashlight, { className: "w-3.5 h-3.5 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: androidStatus?.torchOn ? "Flashlight OFF" : "Flashlight ON" })]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: tapCoords,
											onChange: (e) => setTapCoords(e.target.value),
											placeholder: "Tap X%,Y% (e.g. 50,50)",
											className: "w-40 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 font-mono"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => runMobileQuickAction("tap", tapCoords),
											className: "px-3 py-1.5 rounded-lg text-xs font-medium border border-[#B78CFF]/50 text-[#B78CFF] hover:bg-[#B78CFF]/10",
											children: "Tap Screen %"
										})]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "font-mono text-[11px] text-[#B78CFF]",
										children: "LAUNCH ANDROID APPS & SYSTEM SETTINGS"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap gap-2",
										children: [[
											"YouTube",
											"WhatsApp",
											"Chrome",
											"Maps",
											"Camera",
											"Phone"
										].map((app) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => runMobileQuickAction("open_app", app),
											className: "px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]",
											children: app
										}, app)), [
											{
												key: "wifi",
												label: "Wi-Fi Settings"
											},
											{
												key: "bluetooth",
												label: "Bluetooth"
											},
											{
												key: "display",
												label: "Display"
											},
											{
												key: "battery",
												label: "Battery"
											}
										].map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => runMobileQuickAction("open_settings", s.key),
											className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "w-3 h-3 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: s.label })]
										}, s.key))]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
										onSubmit: (e) => {
											e.preventDefault();
											if (!customAppQuery.trim()) return;
											runMobileQuickAction("open_app", customAppQuery.trim());
										},
										className: "flex items-center gap-2 pt-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: customAppQuery,
											onChange: (e) => setCustomAppQuery(e.target.value),
											placeholder: "App name or Android package (e.g. org.telegram.messenger)...",
											className: "flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "submit",
											className: "px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45",
											children: "Open App"
										})]
									})
								]
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center justify-between",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "font-display text-base font-semibold",
							children: "Granular Permission Guardrails"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
							children: "Enforced server-side before Screen Vision, Browser actions, or Mobile/Desktop Companion commands execute."
						})] })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3",
						children: devicePermissions.map((perm) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2.5 flex flex-col justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-semibold",
										children: perm.label
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: `font-mono text-[10px] font-semibold ${perm.riskLevel === "HIGH" ? "text-rose-400" : perm.riskLevel === "MEDIUM" ? "text-amber-400" : "text-emerald-400"}`,
										children: [perm.riskLevel, " RISK"]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 dark:text-[#8E9BB2] leading-snug",
									children: perm.description
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/10",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: busyKey === perm.permissionKey,
									onClick: () => void handleTogglePermission(perm.permissionKey, { granted: !perm.granted }),
									className: `px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${perm.granted ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40" : "bg-slate-200 dark:bg-white/5 text-slate-500 border-transparent"}`,
									children: perm.granted ? "Granted" : "Blocked"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: busyKey === perm.permissionKey,
									onClick: () => void handleTogglePermission(perm.permissionKey, { requiresConfirmation: !perm.requiresConfirmation }),
									className: `px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${perm.requiresConfirmation ? "border-[#B78CFF]/50 text-[#B78CFF] bg-[#B78CFF]/10" : "border-slate-200 dark:border-white/10 text-slate-400"}`,
									children: perm.requiresConfirmation ? "Confirm Gate: ON" : "Confirm Gate: OFF"
								})]
							})]
						}, perm.permissionKey))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-display text-base font-semibold",
								children: "Connected Control Adapters & Companion Agents"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
								children: "View real online capabilities and pair native Windows/Android/Linux/macOS companion bridges."
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setShowBlueprint((v) => !v),
								className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium text-[#77DDF7] shrink-0",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Terminal, { className: "w-3.5 h-3.5" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Companion Agent Setup Guide" }),
									showBlueprint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3.5 h-3.5" })
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-3",
							children: deviceConnections.map((dev) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2.5",
										children: [dev.platform === "ANDROID" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-4 h-4 text-[#77DDF7]" }) : dev.platform === "WEB" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cpu, { className: "w-4 h-4 text-[#B78CFF]" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laptop, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs font-semibold",
											children: dev.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]",
											children: [
												dev.platform,
												" · ",
												dev.agentType
											]
										})] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: `inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${dev.status === "ONLINE" ? "text-emerald-400" : dev.status === "REVOKED" ? "text-rose-400" : "text-slate-400"}`,
											children: [dev.status === "ONLINE" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-2 h-2 rounded-full bg-emerald-400 animate-pulse" }), dev.status]
										}), dev.agentType !== "WEB_SANDBOX" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: busyKey === dev.id,
											onClick: () => void handleRevokeDevice(dev.id),
											"aria-label": "Revoke device",
											className: "p-1 text-slate-400 hover:text-rose-400",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap gap-2 font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Browser DOM: ", dev.capabilities.supportsBrowserDom ? "YES" : "NO"] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Screen Vision: ", dev.capabilities.supportsScreenCapture ? "YES" : "NO"] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Mouse/Keys: ", dev.capabilities.supportsMouse ? "YES" : "AGENT_REQUIRED"] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Apps: ", dev.capabilities.supportsAppLaunch ? "YES" : "AGENT_REQUIRED"] })
									]
								})]
							}, dev.id))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => void handlePairAgent(e),
							className: "p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: agentName,
									onChange: (e) => setAgentName(e.target.value),
									placeholder: "New companion device label (e.g. My Android Phone / Windows PC)...",
									className: "flex-1 px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
									value: agentPlatform,
									onChange: (e) => setAgentPlatform(e.target.value),
									className: "px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "WINDOWS",
											children: "Windows Desktop Agent"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "ANDROID",
											children: "Android Companion Bridge"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "MACOS",
											children: "macOS Desktop Agent"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
											value: "LINUX",
											children: "Linux Desktop Agent"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "submit",
									disabled: !agentName.trim() || busyKey === "pair",
									className: "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Generate Pairing Token" })]
								})
							]
						}),
						issuedPairing && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs font-semibold text-emerald-300",
									children: [
										"One-Time Pairing Token Generated for ",
										issuedPairing.name,
										" (shown once, stored hashed)"
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void copyText(`${wsOrigin}/ws/agent?deviceId=${encodeURIComponent(issuedPairing.deviceId)}&token=${encodeURIComponent(issuedPairing.token)}`),
									className: "inline-flex items-center gap-1 text-xs font-mono text-[#77DDF7]",
									children: [copiedToken ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: copiedToken ? "Copied WS URL" : "Copy WS URI" })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
								className: "p-2.5 rounded-lg bg-black/50 font-mono text-[11px] overflow-x-auto text-emerald-200",
								children: `${wsOrigin}/ws/agent?deviceId=${issuedPairing.deviceId}&token=${issuedPairing.token}`
							})]
						}),
						showBlueprint && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "font-semibold text-[#77DDF7]",
									children: "Native Companion Integration Architecture (Windows Python & Android Accessibility)"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-slate-600 dark:text-[#9AA8C7]",
									children: [
										"1. ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Windows / Linux / macOS" }),
										": Connect a local Python ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "websockets" }),
										" + ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "pyautogui" }),
										"/",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "uiautomation" }),
										" script to the pairing WebSocket URI above. Listen for JSON messages ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: `{ type: 'execute_action', stepId, actionType, target }` }),
										" and immediately halt local input threads on ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: `{ type: 'emergency_stop' }` }),
										"."
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-slate-600 dark:text-[#9AA8C7]",
									children: [
										"2. ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Android APK" }),
										": FAIZA’s Android app includes built-in ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "FaizaScreenCaptureService" }),
										" (MediaProjection) and opt-in ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "FaizaAccessibilityService" }),
										" (",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "dispatchGesture" }),
										", ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "GLOBAL_ACTION_HOME" }),
										", ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "GLOBAL_ACTION_BACK" }),
										", ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "ACTION_SET_TEXT" }),
										"), plus volume, flashlight, and app-launching intents."
									]
								})
							]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-5 p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
								className: "font-display text-base font-semibold flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bot, { className: "w-4 h-4 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Plan Automation Task" })]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: busyKey === "preset",
								onClick: () => void handleRunPresetBrowserFlow(),
								className: "px-2.5 py-1 rounded-lg border border-[#77DDF7]/45 text-[11px] font-medium text-[#77DDF7] hover:bg-[#77DDF7]/10",
								children: "Run Sample Browser Task"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							onSubmit: (e) => void handleCreateTask(e),
							className: "space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: taskTitle,
									onChange: (e) => setTaskTitle(e.target.value),
									placeholder: "Task title (e.g. Open YouTube on Phone)",
									className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: taskGoal,
									onChange: (e) => setTaskGoal(e.target.value),
									placeholder: "Task goal...",
									className: "w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]",
											children: [
												"STEPS (",
												stepsDraft.length,
												")"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setStepsDraft((prev) => [...prev, {
												actionType: "browser_scroll_down",
												target: ""
											}]),
											className: "text-xs text-[#77DDF7] hover:underline",
											children: "+ Add Step"
										})]
									}), stepsDraft.map((st, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
												value: st.actionType,
												onChange: (e) => setStepsDraft((prev) => prev.map((row, idx) => idx === i ? {
													...row,
													actionType: e.target.value
												} : row)),
												className: "w-1/2 px-2 py-1.5 rounded-lg text-[11px] bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15",
												children: STEP_ACTION_OPTIONS.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: opt.value,
													children: opt.label
												}, opt.value))
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: st.target,
												onChange: (e) => setStepsDraft((prev) => prev.map((row, idx) => idx === i ? {
													...row,
													target: e.target.value
												} : row)),
												placeholder: "Target URL / app / home / on...",
												className: "flex-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
											}),
											stepsDraft.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setStepsDraft((prev) => prev.filter((_, idx) => idx !== i)),
												"aria-label": "Remove step",
												className: "p-1 text-slate-400 hover:text-rose-400",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
											})
										]
									}, i))]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: !taskTitle.trim() || !taskGoal.trim() || busyKey === "create_task",
									className: "w-full py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45",
									children: "Create Execution Plan"
								})
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "lg:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
							className: "font-display text-base font-semibold flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ListChecks, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Automation Queue & Confirmation Gates" })]
						}), automationTasks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 dark:text-[#8E9BB2] py-6",
							children: "No automation plans yet. Create a plan on the left or ask FAIZA in chat/voice to plan a task."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-3 max-h-[420px] overflow-y-auto pr-1",
							children: automationTasks.map((task) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-start justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-sm font-semibold",
											children: task.title
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
											children: task.goal
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `font-mono text-[11px] font-semibold ${task.status === "COMPLETED" ? "text-emerald-400" : task.status === "AWAITING_CONFIRMATION" ? "text-amber-400" : task.status === "FAILED" || task.status === "CANCELLED" ? "text-rose-400" : "text-[#77DDF7]"}`,
											children: task.status
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-1.5",
										children: task.steps.map((st) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 truncate",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-mono text-[10px] text-[#77DDF7] mr-2",
														children: ["#", st.stepIndex + 1]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-medium",
														children: st.actionType
													}),
													st.target && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-slate-500 dark:text-[#8E9BB2] ml-1.5",
														children: ["→ ", st.target]
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[10px] text-slate-400 shrink-0",
												children: st.status
											})]
										}, st.id))
									}),
									task.status === "AWAITING_CONFIRMATION" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Sensitive or companion action requires explicit confirmation." })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: busyKey === task.id,
											onClick: () => void handleExecuteTask(task.id, true),
											className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-[#070911] font-semibold",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Confirm & Execute" })]
										})]
									}),
									task.status === "PLANNED" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex justify-end",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: busyKey === task.id,
											onClick: () => void handleExecuteTask(task.id, false),
											className: "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "w-3.5 h-3.5 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Execute Plan" })]
										})
									}),
									task.errorMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[11px] text-rose-400 flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: task.errorMessage })]
									})
								]
							}, task.id))
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
						className: "font-display text-base font-semibold",
						children: [
							"Security & Action Audit Trail (",
							actionLogs.length,
							")"
						]
					}), actionLogs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-[#8E9BB2]",
						children: "No audited actions recorded yet."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "overflow-x-auto",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
							className: "w-full text-left text-xs border-collapse",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								className: "border-b border-slate-200 dark:border-white/10 font-mono text-[10px] uppercase text-slate-500 dark:text-[#8E9BB2]",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2 pr-3",
										children: "Time"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2 pr-3",
										children: "Module"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2 pr-3",
										children: "Action"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2 pr-3",
										children: "Target"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "py-2",
										children: "Status"
									})
								]
							}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
								className: "divide-y divide-slate-200 dark:divide-white/10",
								children: actionLogs.slice(0, 30).map((log) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2 pr-3 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap",
										children: new Date(log.createdAt).toLocaleTimeString([], {
											hour: "2-digit",
											minute: "2-digit",
											second: "2-digit"
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2 pr-3 font-mono text-[11px]",
										children: log.module
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2 pr-3 font-medium",
										children: log.action
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2 pr-3 max-w-[260px] truncate text-slate-500 dark:text-[#8E9BB2]",
										children: log.target || "—"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "py-2 font-mono text-[11px]",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: log.status === "BLOCKED" || log.status === "FAILED" || log.status === "STOPPED" ? "text-rose-400" : log.status === "PENDING_CONFIRM" ? "text-amber-400" : "text-emerald-400",
											children: log.status
										})
									})
								] }, log.id))
							})]
						})
					})]
				})
			]
		})
	});
};
export { DeviceControlPage };
