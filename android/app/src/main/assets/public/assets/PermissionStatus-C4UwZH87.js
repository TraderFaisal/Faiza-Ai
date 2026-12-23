import { c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { $ as ShieldCheck, I as Users, It as Image, J as Smartphone, Pt as Layers, St as Mic, cn as CircleCheck, et as ShieldAlert, fn as Camera, qt as Eye, st as RefreshCw, vn as Bell, yn as BatteryCharging } from "./index-DypMjaRc.js";
import { it as DeviceAutomationBridge } from "./FaizaContext-CnRDdlk4.js";
// src/components/Automation/PermissionStatus.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PermissionStatus = () => {
	const isNative = DeviceAutomationBridge.isNativeAndroid();
	const [status, setStatus] = (0, import_react.useState)(null);
	const [busyKey, setBusyKey] = (0, import_react.useState)(null);
	const [feedback, setFeedback] = (0, import_react.useState)(null);
	const refresh = (0, import_react.useCallback)(async () => {
		const next = await DeviceAutomationBridge.getPermissionStatus();
		setStatus(next);
	}, []);
	(0, import_react.useEffect)(() => {
		refresh();
		const onFocus = () => {
			if (document.visibilityState === "visible") refresh();
		};
		window.addEventListener("focus", onFocus);
		document.addEventListener("visibilitychange", onFocus);
		return () => {
			window.removeEventListener("focus", onFocus);
			document.removeEventListener("visibilitychange", onFocus);
		};
	}, [refresh]);
	const handleRequest = async (key) => {
		setBusyKey(key);
		setFeedback(null);
		try {
			const res = await DeviceAutomationBridge.requestPermission(key);
			if (res.message) setFeedback(res.message);
			await refresh();
		} catch (err) {
			setFeedback(err instanceof Error ? err.message : "Unable to request permission.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleGrantAll = async () => {
		setBusyKey("all");
		setFeedback(null);
		try {
			const res = await DeviceAutomationBridge.requestAllEssentialPermissions();
			setStatus(res);
			const count = [
				res.notifications,
				res.camera,
				res.microphone
			].filter(Boolean).length;
			setFeedback(count === 3 ? "All essential permissions (Notifications, Camera, Microphone) are granted!" : `Updated permissions (${count}/3 core active). Tap any remaining card to allow it.`);
		} catch (err) {
			setFeedback(err instanceof Error ? err.message : "Unable to request permissions.");
		} finally {
			setBusyKey(null);
		}
	};
	const handleTestNotification = () => {
		try {
			if (typeof window === "undefined" || !("Notification" in window)) {
				setFeedback("Browser Notification API is not supported on this device.");
				return;
			}
			if (Notification.permission !== "granted") {
				setFeedback("Allow Notifications first, then tap Test Alert.");
				return;
			}
			new Notification("FAIZA AI", {
				body: "Notifications are working properly on this device!",
				icon: "/assets/faiza-avatar.png"
			});
			setFeedback("Test notification sent.");
		} catch (err) {
			setFeedback(err instanceof Error ? err.message : "Could not send test notification.");
		}
	};
	const cards = [
		{
			key: "notifications",
			title: "Notifications & Alerts",
			description: "Delivers reminders, background voice controls, task completion alerts, and Android 13+ foreground status.",
			granted: Boolean(status?.notifications),
			icon: Bell,
			requiredFor: "Reminders & APK Services",
			essential: true,
			browserSupported: true
		},
		{
			key: "camera",
			title: "Camera Access",
			description: "Powers Prescription Reader, medical report capture, visual Q&A, and live camera analysis.",
			granted: Boolean(status?.camera),
			icon: Camera,
			requiredFor: "Doctor Scan & Vision",
			essential: true,
			browserSupported: true
		},
		{
			key: "microphone",
			title: "Microphone Permission",
			description: "Powers Android SpeechRecognizer, Wake-Word detection, and hands-free Bangla/English voice mode.",
			granted: Boolean(status?.microphone),
			icon: Mic,
			requiredFor: "Voice Intelligence",
			essential: true,
			browserSupported: true
		},
		{
			key: "media",
			title: "Photos & Media Access",
			description: "Lets you pick prescriptions, lab reports, and screenshots stored on your phone gallery.",
			granted: Boolean(status?.mediaImages),
			icon: Image,
			requiredFor: "Uploads & Gallery",
			essential: true,
			browserSupported: true
		},
		{
			key: "contacts",
			title: "Contacts (On-Device Only)",
			description: "Resolves contact names strictly locally on your phone before opening a WhatsApp chat.",
			granted: Boolean(status?.contacts),
			icon: Users,
			requiredFor: "WhatsApp Contacts"
		},
		{
			key: "accessibility",
			title: "Android Accessibility Service",
			description: "Reads visible UI trees, clicks buttons, scrolls, navigates, and types into focused text inputs.",
			granted: Boolean(status?.accessibility && status?.accessibilityConnected),
			icon: Smartphone,
			requiredFor: "App Control & Keyboard Engine"
		},
		{
			key: "overlay",
			title: "Display Over Other Apps",
			description: "Lets the Floating FAIZA Holographic Orb stay interactive above WhatsApp, Chrome, and other apps.",
			granted: Boolean(status?.overlay),
			icon: Layers,
			requiredFor: "Floating Orb Overlay"
		},
		{
			key: "screen_capture",
			title: "MediaProjection Screen Capture",
			description: "Captures active Android screen frames for Screen Vision and Trading chart inspection.",
			granted: Boolean(status?.screenCapture),
			icon: Eye,
			requiredFor: "Visual Screen Analysis"
		},
		{
			key: "battery_optimization",
			title: "Unrestricted Background Battery",
			description: "Prevents Android from aggressively killing the Foreground Voice or Floating Orb service.",
			granted: Boolean(status?.batteryOptimizationIgnored),
			icon: BatteryCharging,
			requiredFor: "Background Stability"
		}
	];
	const grantedCount = cards.filter((c) => c.granted).length;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 flex-wrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]",
						children: "Device & APK Permissions Hub"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "text-[10px] font-mono px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
						children: [
							grantedCount,
							"/",
							cards.length,
							" ACTIVE"
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5",
					children: isNative ? `Connected to Native Android SDK ${status?.sdkInt || "Device"}. Allow all essential permissions for full APK control.` : "Web Browser mode active. Camera, Microphone & Notifications work right here; Accessibility & Overlay activate in the Android APK."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: busyKey === "all",
							onClick: () => void handleGrantAll(),
							className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: busyKey === "all" ? "Requesting..." : "Grant All Essential Access" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleTestNotification,
							className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test Alert" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void refresh(),
							className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Recheck" })]
						})
					]
				})]
			}),
			feedback && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-3 rounded-xl border border-[#77DDF7]/40 bg-[#77DDF7]/10 text-xs text-slate-800 dark:text-[#77DDF7]",
				children: feedback
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-1 md:grid-cols-2 gap-3",
				children: cards.map((card) => {
					const Icon = card.icon;
					const badgeText = card.granted ? "GRANTED" : isNative || card.browserSupported ? "ACTION NEEDED" : "APK REQUIRED";
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `p-3.5 sm:p-4 rounded-xl border flex flex-col justify-between gap-3 ${card.granted ? "border-emerald-500/35 bg-emerald-500/5" : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911]"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start gap-2.5 min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `p-2 rounded-lg shrink-0 ${card.granted ? "bg-emerald-500/15 text-emerald-500 dark:text-emerald-400" : "bg-amber-500/15 text-amber-500 dark:text-amber-400"}`,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5 flex-wrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]",
											children: card.title
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/5 text-slate-600 dark:text-[#8E9BB2]",
											children: card.requiredFor
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-slate-600 dark:text-[#9AA8C7] leading-relaxed",
										children: card.description
									})]
								})]
							}), card.granted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `text-[11px] font-mono ${card.granted ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`,
								children: badgeText
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: busyKey === card.key || busyKey === "all",
								onClick: () => void handleRequest(card.key),
								className: "px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#0284C7] dark:text-[#77DDF7] hover:bg-[#77DDF7]/20 disabled:opacity-50",
								children: busyKey === card.key ? "Opening..." : card.granted ? "Configure" : "Enable / Grant"
							})]
						})]
					}, card.key);
				})
			})
		]
	});
};
export { PermissionStatus as t };
