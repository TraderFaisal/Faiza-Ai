import { c as require_react, d as __toESM, n as require_jsx_runtime } from "./createLucideIcon-BzT-_Zc8.js";
import { $ as ShieldCheck, Ot as Mail, cn as CircleCheck, dn as Check, j as X, q as Sparkles, st as RefreshCw, tn as Copy, vn as Bell, z as TriangleAlert } from "./index-DypMjaRc.js";
import { t as ClipboardPaste } from "./clipboard-paste-8Jz9FENT.js";
import { n as CreditCard, t as Wallet } from "./wallet-JX6mDSoN.js";
import { t as KeyRound } from "./key-round-CczUnJHr.js";
import { t as Laptop } from "./laptop-KHuRSvPU.js";
import { r as useFaiza, xt as apiClient } from "./FaizaContext-CnRDdlk4.js";
// src/pages/Billing/BillingDashboard.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function formatMoney(cents, currency = "USD") {
	if (cents <= 0) return "Free";
	return new Intl.NumberFormat("en-US", {
		style: "currency",
		currency,
		minimumFractionDigits: cents % 100 === 0 ? 0 : 2
	}).format(cents / 100);
}
function formatDate(iso) {
	if (!iso) return "—";
	return new Date(iso).toLocaleString([], {
		year: "numeric",
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit"
	});
}
function getMethodNeonClasses(code) {
	switch (code.toUpperCase()) {
		case "BKASH": return {
			card: "border-[#FF2E93]/60 bg-gradient-to-br from-[#1B0918] via-[#0D1021] to-[#0A0E1B] shadow-[0_0_30px_rgba(255,46,147,0.24)] hover:border-[#FF2E93]",
			badge: "text-[#FF4FA3]",
			button: "border-[#FF2E93]/60 bg-[#FF2E93]/15 text-[#FF85C0] hover:bg-[#FF2E93]/25",
			valueBox: "border-[#FF2E93]/35 bg-[#120715]/90 text-[#FFD1E8]"
		};
		case "NAGAD": return {
			card: "border-[#FF7A18]/60 bg-gradient-to-br from-[#1F1007] via-[#0F1020] to-[#0A0E1B] shadow-[0_0_30px_rgba(255,122,24,0.24)] hover:border-[#FF7A18]",
			badge: "text-[#FF9547]",
			button: "border-[#FF7A18]/60 bg-[#FF7A18]/15 text-[#FFB37A] hover:bg-[#FF7A18]/25",
			valueBox: "border-[#FF7A18]/35 bg-[#170C05]/90 text-[#FFE1C7]"
		};
		case "BINANCE": return {
			card: "border-[#FACC15]/60 bg-gradient-to-br from-[#1C1606] via-[#0F1122] to-[#0A0E1B] shadow-[0_0_30px_rgba(250,204,21,0.22)] hover:border-[#FACC15]",
			badge: "text-[#FDE047]",
			button: "border-[#FACC15]/60 bg-[#FACC15]/15 text-[#FEF08A] hover:bg-[#FACC15]/25",
			valueBox: "border-[#FACC15]/35 bg-[#141004]/90 text-[#FEF9C3]"
		};
		case "USDT_TRC20": return {
			card: "border-[#00F5D4]/60 bg-gradient-to-br from-[#061D1C] via-[#0B1226] to-[#0A0E1B] shadow-[0_0_30px_rgba(0,245,212,0.24)] hover:border-[#00F5D4]",
			badge: "text-[#2DFCE0]",
			button: "border-[#00F5D4]/60 bg-[#00F5D4]/15 text-[#8CFCEB] hover:bg-[#00F5D4]/25",
			valueBox: "border-[#00F5D4]/35 bg-[#041415]/90 text-[#CCFBF1]"
		};
		default: return {
			card: "border-[#B78CFF]/60 bg-gradient-to-br from-[#170D28] via-[#0D1224] to-[#0A0E1B] shadow-[0_0_30px_rgba(183,140,255,0.24)] hover:border-[#B78CFF]",
			badge: "text-[#C4A1FF]",
			button: "border-[#B78CFF]/60 bg-[#B78CFF]/15 text-[#DFCDFF] hover:bg-[#B78CFF]/25",
			valueBox: "border-[#B78CFF]/35 bg-[#10091E]/90 text-[#EDE9FE]"
		};
	}
}
var BillingDashboard = () => {
	const { publicPlans, entitlement: ctxEntitlement, accountBlocked, refreshEntitlement, markNotificationRead, markAllNotificationsRead } = useFaiza();
	const [dashboard, setDashboard] = (0, import_react.useState)(null);
	const [plans, setPlans] = (0, import_react.useState)(publicPlans);
	const [paymentMethods, setPaymentMethods] = (0, import_react.useState)([]);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [error, setError] = (0, import_react.useState)(null);
	const [copiedId, setCopiedId] = (0, import_react.useState)(null);
	const [redeemInput, setRedeemInput] = (0, import_react.useState)("");
	const [confirmRedeemOpen, setConfirmRedeemOpen] = (0, import_react.useState)(false);
	const [redeeming, setRedeeming] = (0, import_react.useState)(false);
	const [redeemResult, setRedeemResult] = (0, import_react.useState)(null);
	const [checkoutPlan, setCheckoutPlan] = (0, import_react.useState)(null);
	const [paymentMethod, setPaymentMethod] = (0, import_react.useState)("BKASH");
	const [gatewayTxId, setGatewayTxId] = (0, import_react.useState)("");
	const [submittingCheckout, setSubmittingCheckout] = (0, import_react.useState)(false);
	const [checkoutMessage, setCheckoutMessage] = (0, import_react.useState)(null);
	const [verifyingPaymentId, setVerifyingPaymentId] = (0, import_react.useState)(null);
	const loadDashboard = (0, import_react.useCallback)(async () => {
		setLoading(true);
		setError(null);
		try {
			const [dashData, plansData, methodsData] = await Promise.all([
				apiClient.getLicenseDashboard(),
				apiClient.listPublicPlans(),
				apiClient.listPublicPaymentMethods().catch(() => [])
			]);
			setDashboard(dashData);
			setPlans(plansData);
			setPaymentMethods(methodsData);
			if (methodsData.length > 0) setPaymentMethod((prev) => methodsData.some((m) => m.code === prev) ? prev : methodsData[0].code);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to load payment & license dashboard.");
		} finally {
			setLoading(false);
		}
	}, []);
	(0, import_react.useEffect)(() => {
		loadDashboard();
	}, [loadDashboard]);
	const ent = dashboard?.entitlement || ctxEntitlement;
	const activeLic = ent?.activeLicense;
	const handleCopyValue = async (key, value) => {
		try {
			await navigator.clipboard.writeText(value);
			setCopiedId(key);
			setTimeout(() => {
				setCopiedId((curr) => curr === key ? null : curr);
			}, 2e3);
		} catch {}
	};
	const handlePasteCode = async () => {
		try {
			const clip = await navigator.clipboard.readText();
			if (clip) setRedeemInput(clip.trim().toUpperCase());
		} catch {}
	};
	const handleValidateRedeem = (e) => {
		e.preventDefault();
		if (redeemInput.trim().toUpperCase().replace(/\s+/g, "").length < 6) {
			setRedeemResult({
				ok: false,
				text: "Please enter a valid redeem code (e.g. FAIZA-PLUS-XXXX-XXXX)."
			});
			return;
		}
		setRedeemResult(null);
		setConfirmRedeemOpen(true);
	};
	const handleConfirmRedeem = async () => {
		setConfirmRedeemOpen(false);
		setRedeeming(true);
		setRedeemResult(null);
		try {
			const res = await apiClient.redeemCode(redeemInput);
			setRedeemResult({
				ok: true,
				text: res.message
			});
			setRedeemInput("");
			await Promise.all([loadDashboard(), refreshEntitlement()]);
		} catch (err) {
			setRedeemResult({
				ok: false,
				text: err instanceof Error ? err.message : "Failed to redeem license code."
			});
		} finally {
			setRedeeming(false);
		}
	};
	const openCheckoutWithMethod = (methodCode, targetPlan) => {
		const defaultPaidPlan = targetPlan || plans.find((p) => p.code === "PRO" && p.priceCents > 0) || plans.find((p) => p.priceCents > 0) || null;
		if (!defaultPaidPlan) return;
		setCheckoutPlan(defaultPaidPlan);
		if (methodCode) setPaymentMethod(methodCode);
		setCheckoutMessage(null);
	};
	const handleCheckoutSubmit = async (e) => {
		e.preventDefault();
		if (!checkoutPlan) return;
		setSubmittingCheckout(true);
		setCheckoutMessage(null);
		try {
			const res = await apiClient.createCheckout({
				planId: checkoutPlan.id,
				paymentMethod,
				gatewayTransactionId: gatewayTxId.trim() || void 0
			});
			if (res.checkoutUrl) setCheckoutMessage({
				ok: true,
				text: `${res.message} Reference: ${res.payment.paymentReference}`,
				url: res.checkoutUrl
			});
			else setCheckoutMessage({
				ok: true,
				text: res.message
			});
			setGatewayTxId("");
			await loadDashboard();
		} catch (err) {
			setCheckoutMessage({
				ok: false,
				text: err instanceof Error ? err.message : "Checkout submission failed."
			});
		} finally {
			setSubmittingCheckout(false);
		}
	};
	const handleVerifyPayment = async (paymentId) => {
		setVerifyingPaymentId(paymentId);
		try {
			if ((await apiClient.verifyPayment(paymentId)).verified) await Promise.all([loadDashboard(), refreshEntitlement()]);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Payment is still pending verification.");
		} finally {
			setVerifyingPaymentId(null);
		}
	};
	const msgLimit = ent?.limits.dailyMessages ?? 40;
	const msgUsed = ent?.dailyMessagesUsed ?? 0;
	const msgPct = msgLimit >= 99999 ? 8 : Math.min(100, Math.round(msgUsed / Math.max(1, msgLimit) * 100));
	const memLimit = ent?.limits.maxMemories ?? 25;
	const memUsed = ent?.memoryCount ?? 0;
	const memPct = memLimit >= 99999 ? 8 : Math.min(100, Math.round(memUsed / Math.max(1, memLimit) * 100));
	const boundDevice = ent?.registeredDevices.find((d) => d.deviceId === activeLic?.boundDeviceId) || ent?.registeredDevices.find((d) => d.deviceId === ent?.currentDeviceId) || ent?.registeredDevices[0];
	const unreadCount = (dashboard?.notifications || []).filter((n) => !n.isRead).length;
	const selectedMethodObj = paymentMethods.find((m) => m.code === paymentMethod) || null;
	const paidPlans = plans.filter((p) => p.priceCents > 0);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 min-h-0 faiza-mobile-scroll pb-[max(5.5rem,env(safe-area-inset-bottom))] relative bg-[#050711] text-[#EAF0FA]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				"aria-hidden": "true",
				className: "pointer-events-none fixed inset-0 overflow-hidden opacity-85",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#FF2E93]/18 blur-[120px]" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute top-1/4 right-0 w-[420px] h-[420px] rounded-full bg-[#00F5D4]/14 blur-[130px]" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute bottom-0 left-1/3 w-[440px] h-[360px] rounded-full bg-[#8B5CF6]/18 blur-[140px]" })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-2xl p-6 sm:p-7 border border-[#77DDF7]/35 bg-gradient-to-r from-[#0C1225]/95 via-[#160D2B]/90 to-[#0B1726]/95 shadow-[0_0_40px_rgba(119,221,247,0.16)] flex flex-wrap items-center justify-between gap-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "font-display text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-[#00F5D4] via-[#77DDF7] to-[#FF4FA3] bg-clip-text text-transparent",
								children: "Payments, Plans & Lifetime License"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm text-[#B7C4DE] max-w-2xl",
								children: "Pay once via bKash, Nagad, Binance Pay, or USDT (TRC-20), or redeem a lifetime key for permanent FAIZA access."
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void Promise.all([loadDashboard(), refreshEntitlement()]),
							disabled: loading,
							className: "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-[#00F5D4]/50 bg-[#071820]/80 text-[#77DDF7] shadow-[0_0_18px_rgba(0,245,212,0.22)] hover:border-[#00F5D4] hover:text-white transition-all whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `w-3.5 h-3.5 ${loading ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Refresh Status" })]
						})]
					}),
					accountBlocked && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl border border-rose-500/60 bg-rose-950/50 shadow-[0_0_24px_rgba(244,63,94,0.22)] flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 text-rose-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm font-semibold text-rose-200",
							children: ["Account ", accountBlocked.status === "BANNED" ? "Banned" : "Suspended"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-rose-200/90 mt-1",
							children: accountBlocked.message
						})] })]
					}),
					ent && !ent.deviceAuthorized && ent.deviceMismatchMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl border border-amber-400/60 bg-amber-950/40 shadow-[0_0_24px_rgba(251,191,36,0.2)] flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laptop, { className: "w-5 h-5 text-amber-300 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm font-semibold text-amber-200",
							children: "Device Binding Notice"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-amber-100/90 mt-1",
							children: ent.deviceMismatchMessage
						})] })]
					}),
					error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 rounded-xl border border-rose-500/45 bg-rose-950/40 text-xs text-rose-200 flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: error }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setError(null),
							className: "text-rose-200 hover:text-white",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "w-5 h-5 text-[#00F5D4]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-xl font-semibold text-white",
									children: "Direct Payment Channels"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-[#9AA8C7]",
									children: "Send your one-time lifetime plan amount to any channel below, copy the address/number, then submit your TrxID."
								})] })]
							}), paidPlans.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => openCheckoutWithMethod(paymentMethods[0]?.code),
								className: "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF2E93] via-[#B78CFF] to-[#00F5D4] text-[#050711] shadow-[0_0_24px_rgba(183,140,255,0.4)] hover:opacity-95 transition-opacity whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Submit Payment TrxID" })]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-4",
							children: paymentMethods.map((pm) => {
								const neon = getMethodNeonClasses(pm.code);
								const isCopied = copiedId === pm.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: `rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${neon.card}`,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
													className: "font-display text-lg font-bold text-white",
													children: pm.label
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: `font-mono text-[11px] font-medium ${neon.badge}`,
													children: pm.accountType
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => openCheckoutWithMethod(pm.code),
													className: `px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${neon.button}`,
													children: ["Pay via ", pm.label]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: `rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${neon.valueBox}`,
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
													className: "font-mono text-xs sm:text-sm font-semibold break-all select-all",
													children: pm.accountValue
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void handleCopyValue(pm.id, pm.accountValue),
													"aria-label": `Copy ${pm.label} address`,
													className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white shrink-0 transition-colors",
													children: isCopied ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-[#00F5D4]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copied" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copy" })] })
												})]
											}),
											pm.instructions && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-xs text-[#CBD5EA]/90 leading-relaxed",
												children: pm.instructions
											})
										]
									})
								}, pm.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
						className: "rounded-2xl border border-[#77DDF7]/40 bg-gradient-to-br from-[#0A1328]/95 via-[#0E1025]/95 to-[#120B24]/95 shadow-[0_0_30px_rgba(119,221,247,0.14)] p-5 sm:p-6",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:col-span-5 space-y-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-5 h-5 text-[#00F5D4]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-mono text-[#77DDF7]",
											children: "Current Entitlement"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-baseline gap-3 flex-wrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-2xl font-bold text-white",
											children: ent?.effectivePlanName || "FAIZA Free"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-xs font-semibold text-[#00F5D4]",
											children: ent?.isLifetime ? "LIFETIME LICENSE" : ent?.effectivePlanCode || "FREE"
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-2 gap-3 pt-1 text-xs",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[#8E9BB2]",
												children: "License Status"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-0.5 font-mono font-medium text-[#00F5D4]",
												children: activeLic ? activeLic.status : "ACTIVE (FREE TIER)"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[#8E9BB2]",
												children: "Model Tier"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-0.5 font-mono font-medium text-[#FF6EC7]",
												children: ent?.limits.allowedModelTier || "FAST"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[#8E9BB2]",
												children: "License ID"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-0.5 font-mono text-[11px] truncate text-[#EAF0FA]",
												children: activeLic?.licenseNumber || "STANDARD-FREE"
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[#8E9BB2]",
												children: "Activated"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-0.5 font-mono text-[11px] truncate text-[#EAF0FA]",
												children: activeLic ? formatDate(activeLic.activationDate) : "Account Default"
											})] })
										]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 lg:border-l lg:border-white/10 lg:pl-6",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[#9AA8C7]",
												children: "Daily Messages"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-medium text-[#77DDF7]",
												children: [
													msgUsed,
													" / ",
													msgLimit >= 99999 ? "Unlimited" : msgLimit
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-2 w-full rounded-full bg-white/10 overflow-hidden",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "h-full rounded-full bg-gradient-to-r from-[#00F5D4] via-[#77DDF7] to-[#B78CFF] shadow-[0_0_12px_rgba(0,245,212,0.6)]",
												style: { width: `${msgPct}%` }
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] text-[#9AA8C7]",
											children: [
												"Live Voice: ",
												ent?.limits.voiceLiveAccess ? "Enabled" : "Standard fallback",
												" · YouTube:",
												" ",
												ent?.limits.youtubeCommands ? "Enabled" : "Upgrade required"
											]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[#9AA8C7]",
												children: "Persistent Memory"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono tabular-nums font-medium text-[#FF6EC7]",
												children: [
													memUsed,
													" / ",
													memLimit >= 99999 ? "Unlimited" : memLimit
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-2 w-full rounded-full bg-white/10 overflow-hidden",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "h-full rounded-full bg-gradient-to-r from-[#B78CFF] via-[#FF2E93] to-[#FF7A18] shadow-[0_0_12px_rgba(255,46,147,0.5)]",
												style: { width: `${memPct}%` }
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] text-[#9AA8C7]",
											children: [
												"Custom Personality: ",
												ent?.limits.customPersonality ? "Unlocked" : "Basic",
												" · Priority:",
												" ",
												ent?.limits.priorityProcessing ? "Enabled" : "Standard"
											]
										})
									]
								})]
							})]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-6",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-7 rounded-2xl border border-[#B78CFF]/45 bg-gradient-to-br from-[#130C27]/95 to-[#0A0F20]/95 shadow-[0_0_28px_rgba(183,140,255,0.16)] p-5 sm:p-6 space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 text-[#B78CFF]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-base font-semibold text-white",
											children: "Redeem Lifetime Code"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-[11px] text-[#9AA8C7]",
										children: "Single-use · One-device binding"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: handleValidateRedeem,
									className: "flex flex-col sm:flex-row gap-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative flex-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											value: redeemInput,
											onChange: (e) => setRedeemInput(e.target.value.toUpperCase()),
											placeholder: "FAIZA-PLUS-XXXX-XXXX",
											spellCheck: false,
											autoComplete: "off",
											className: "w-full h-11 pl-3.5 pr-20 rounded-xl bg-[#050711] border border-[#B78CFF]/40 font-mono text-sm tracking-wider text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#00F5D4]"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => void handlePasteCode(),
											className: "absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#9AA8C7] hover:text-[#00F5D4]",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardPaste, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Paste" })]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "submit",
										disabled: redeeming || !redeemInput.trim(),
										className: "h-11 px-5 rounded-xl bg-gradient-to-r from-[#B78CFF] to-[#77DDF7] text-[#050711] text-sm font-semibold shadow-[0_0_20px_rgba(183,140,255,0.35)] disabled:opacity-45 transition-opacity whitespace-nowrap",
										children: redeeming ? "Activating..." : "Activate Code"
									})]
								}),
								redeemResult && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${redeemResult.ok ? "border-[#00F5D4]/50 bg-[#00F5D4]/10 text-[#A7F3D0]" : "border-rose-500/50 bg-rose-500/10 text-rose-200"}`,
									children: [redeemResult.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-[#00F5D4] shrink-0 mt-0.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-rose-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: redeemResult.text })]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-5 rounded-2xl border border-[#77DDF7]/40 bg-gradient-to-br from-[#081526]/95 to-[#0B0E1D]/95 shadow-[0_0_28px_rgba(119,221,247,0.14)] p-5 sm:p-6 space-y-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laptop, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "font-display text-base font-semibold text-white",
											children: "Registered Device"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-mono text-[11px] font-semibold ${ent?.deviceAuthorized ? "text-[#00F5D4]" : "text-amber-300"}`,
										children: ent?.deviceAuthorized ? "AUTHORIZED" : "LOCKED"
									})]
								}),
								boundDevice ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1.5 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between gap-2 py-1 border-b border-white/10",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[#8E9BB2]",
												children: "Device"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-medium truncate text-white",
												children: boundDevice.deviceName
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between gap-2 py-1 border-b border-white/10",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[#8E9BB2]",
												children: "Device ID"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[11px] text-[#77DDF7]",
												children: boundDevice.deviceId
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between gap-2 py-1 border-b border-white/10",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[#8E9BB2]",
												children: "Platform"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-white",
												children: boundDevice.devicePlatform
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex justify-between gap-2 py-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[#8E9BB2]",
												children: "Last Activity"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-mono text-[11px] text-[#CBD5EA]",
												children: formatDate(boundDevice.lastActivityAt)
											})]
										})
									]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-[#8E9BB2]",
									children: "Device proof initializes automatically with your active session."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-[#8E9BB2] pt-1",
									children: "Each lifetime license binds to one verified device. Need a device transfer? Contact FAIZA Support."
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap items-end justify-between gap-2",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-display text-xl font-semibold text-white",
								children: "Lifetime Plans"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#9AA8C7]",
								children: "Pay once, keep forever. Zero monthly or annual recurring billing."
							})] })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-3 gap-5",
							children: plans.map((plan) => {
								const isCurrent = ent?.accountPlanCode === plan.code;
								const isPro = plan.code === "PRO";
								const isPlus = plan.code === "PLUS";
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: `rounded-2xl p-6 flex flex-col justify-between gap-5 border transition-all ${isPro ? "border-[#FF2E93]/65 bg-gradient-to-b from-[#1A0D2E] via-[#0F1124] to-[#080B18] shadow-[0_0_34px_rgba(255,46,147,0.22)]" : isPlus ? "border-[#00F5D4]/60 bg-gradient-to-b from-[#081D26] via-[#0C1324] to-[#080B18] shadow-[0_0_32px_rgba(0,245,212,0.18)]" : "border-white/15 bg-[#0C1220]"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "space-y-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-xs font-bold tracking-wider uppercase",
													style: { color: isPro ? "#FF6EC7" : isPlus ? "#00F5D4" : plan.color || "#77DDF7" },
													children: plan.badge || plan.code
												}), isCurrent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[11px] text-[#00F5D4] font-semibold",
													children: "CURRENT PLAN"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
													className: "font-display text-lg font-semibold text-white",
													children: plan.name
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "mt-2 flex items-baseline gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-display text-3xl font-bold tabular-nums text-white",
														children: formatMoney(plan.priceCents, plan.currency)
													}), plan.priceCents > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs text-[#9AA8C7]",
														children: "one-time · lifetime"
													})]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "mt-2 text-xs text-[#9AA8C7] leading-relaxed",
													children: plan.description
												})
											] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
												className: "space-y-2 pt-2 border-t border-white/10",
												children: plan.features.map((feat) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
													className: "flex items-start gap-2 text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: `w-3.5 h-3.5 shrink-0 mt-0.5 ${feat.enabled ? isPro ? "text-[#FF6EC7]" : "text-[#00F5D4]" : "text-slate-500 opacity-40"}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: feat.enabled ? "text-[#DCE6FA]" : "text-slate-500 line-through",
														children: feat.label
													})]
												}, feat.id))
											})
										]
									}), plan.priceCents > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => openCheckoutWithMethod(paymentMethods[0]?.code, plan),
										disabled: isCurrent,
										className: `w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all ${isCurrent ? "border border-white/15 text-slate-400 cursor-default" : isPro ? "bg-gradient-to-r from-[#FF2E93] via-[#B78CFF] to-[#00F5D4] text-[#050711] shadow-[0_0_24px_rgba(255,46,147,0.35)] hover:opacity-95" : "bg-gradient-to-r from-[#00F5D4] to-[#77DDF7] text-[#050711] shadow-[0_0_22px_rgba(0,245,212,0.3)] hover:opacity-95"}`,
										children: isCurrent ? "Active Lifetime Plan" : `Buy ${plan.name} Lifetime`
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "py-2.5 px-4 rounded-xl text-center text-xs font-mono text-[#8E9BB2] border border-white/10",
										children: "Default Starter Tier"
									})]
								}, plan.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-[#77DDF7]/30 bg-[#0B1120]/95 p-5 sm:p-6 space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "w-4 h-4 text-[#77DDF7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									className: "font-display text-base font-semibold text-white",
									children: ["Notifications & Announcements ", unreadCount > 0 ? `(${unreadCount} unread)` : ""]
								})]
							}), unreadCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => {
									markAllNotificationsRead();
									setDashboard((prev) => prev ? {
										...prev,
										notifications: prev.notifications.map((n) => ({
											...n,
											isRead: true
										}))
									} : prev);
								},
								className: "text-xs text-[#00F5D4] hover:underline",
								children: "Mark all read"
							})]
						}), (dashboard?.notifications || []).length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-[#8E9BB2]",
							children: "No license notices or announcements at this time."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "divide-y divide-white/10",
							children: (dashboard?.notifications || []).slice(0, 10).map((n) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "py-3 flex items-start justify-between gap-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-1 min-w-0",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] uppercase text-[#FF6EC7]",
													children: n.category
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-sm font-medium text-white",
													children: n.title
												}),
												!n.isRead && n.userId !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "font-mono text-[10px] text-[#00F5D4]",
													children: "NEW"
												})
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-[#9AA8C7]",
											children: n.message
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-mono text-[10px] text-[#64748B]",
											children: formatDate(n.createdAt)
										})
									]
								}), !n.isRead && n.userId !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										markNotificationRead(n.id);
										setDashboard((prev) => prev ? {
											...prev,
											notifications: prev.notifications.map((x) => x.id === n.id ? {
												...x,
												isRead: true
											} : x)
										} : prev);
									},
									className: "shrink-0 text-[11px] font-mono text-[#00F5D4] hover:underline",
									children: "Mark read"
								})]
							}, n.id))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "grid grid-cols-1 lg:grid-cols-2 gap-6",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border border-[#00F5D4]/30 bg-[#0B1120]/95 p-5 space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "w-4 h-4 text-[#00F5D4]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-base font-semibold text-white",
									children: "Payment History"
								})]
							}), (dashboard?.payments || []).length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#8E9BB2]",
								children: "No one-time payment records yet."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "overflow-x-auto",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-left text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "Reference"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "Method / Plan"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "Amount"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "Status"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 text-right",
												children: "Action"
											})
										]
									}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-white/10 font-mono",
										children: (dashboard?.payments || []).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 pr-3 text-[11px]",
												children: [p.paymentReference, p.gatewayTransactionId && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "block text-[10px] text-[#77DDF7]",
													children: ["TX: ", p.gatewayTransactionId]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 pr-3",
												children: [
													p.paymentMethod,
													" · ",
													p.planCode || "—"
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 pr-3 tabular-nums",
												children: formatMoney(p.amountCents, p.currency)
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 pr-3",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: p.paymentStatus === "PAID" ? "text-[#00F5D4]" : p.paymentStatus === "PENDING" ? "text-amber-300" : "text-rose-400",
													children: p.paymentStatus
												})
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 text-right",
												children: p.paymentStatus === "PENDING" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => void handleVerifyPayment(p.id),
													disabled: verifyingPaymentId === p.id,
													className: "text-[11px] text-[#77DDF7] hover:underline",
													children: verifyingPaymentId === p.id ? "Checking..." : "Check"
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-[#8E9BB2]",
													children: new Date(p.paymentDate).toLocaleDateString()
												})
											})
										] }, p.id))
									})]
								})
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border border-[#B78CFF]/30 bg-[#0B1120]/95 p-5 space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-[#FF6EC7]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-display text-base font-semibold text-white",
									children: "License History"
								})]
							}), (dashboard?.licenses || []).length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#8E9BB2]",
								children: "No paid or redeemed licenses yet."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "overflow-x-auto",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
									className: "w-full text-left text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
										className: "border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "License ID"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "Plan"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2 pr-3",
												children: "Source"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
												className: "py-2",
												children: "Status"
											})
										]
									}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
										className: "divide-y divide-white/10 font-mono",
										children: (dashboard?.licenses || []).map((l) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 pr-3 text-[11px]",
												children: l.licenseNumber
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
												className: "py-2.5 pr-3",
												children: [
													l.planCode,
													" ",
													l.isLifetime ? "· Lifetime" : ""
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5 pr-3 text-[11px]",
												children: l.licenseType
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
												className: "py-2.5",
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: l.status === "ACTIVE" ? "text-[#00F5D4]" : l.status === "REVOKED" ? "text-rose-400" : "text-slate-400",
													children: l.status
												})
											})
										] }, l.id))
									})]
								})
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-white/10 bg-[#0B1120]/90 px-5 py-4 flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5 text-xs text-[#9AA8C7]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, { className: "w-4 h-4 text-[#00F5D4]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
								"Need license assistance, payment verification, or a device transfer reset? Contact",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
									className: "text-white",
									children: "faisal.sokal55@gmail.com"
								}),
								"."
							] })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-mono text-[11px] text-[#77DDF7]",
							children: "FAIZA Lifetime Licensing"
						})]
					})
				]
			}),
			confirmRedeemOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "dialog",
				"aria-modal": "true",
				className: "fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-md rounded-2xl border border-[#B78CFF]/50 bg-[#0B1122] shadow-[0_0_40px_rgba(183,140,255,0.3)] p-6 space-y-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-display text-lg font-semibold text-white",
							children: "Confirm Code Activation"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#9AA8C7] leading-relaxed",
							children: [
								"You are about to activate license key",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-[#00F5D4] font-semibold",
									children: redeemInput.trim().toUpperCase()
								}),
								" ",
								"on this device (",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-white",
									children: boundDevice?.deviceName || "Current Device"
								}),
								"). Lifetime licenses are permanently bound to one device unless reset by support."
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-end gap-2.5 pt-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setConfirmRedeemOpen(false),
								className: "px-4 py-2 rounded-xl text-xs border border-white/15 text-[#9AA8C7] hover:text-white",
								children: "Cancel"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void handleConfirmRedeem(),
								className: "px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5D4] to-[#B78CFF] text-[#050711]",
								children: "Activate Lifetime License"
							})]
						})
					]
				})
			}),
			checkoutPlan && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "dialog",
				"aria-modal": "true",
				className: "fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-xl max-h-[90dvh] faiza-mobile-scroll rounded-2xl border border-[#00F5D4]/55 bg-[#0A1020] shadow-[0_0_45px_rgba(0,245,212,0.28)] p-5 sm:p-6 space-y-5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "font-display text-lg font-bold text-white",
							children: [checkoutPlan.name, " · One-Time Checkout"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-[#77DDF7]",
							children: [formatMoney(checkoutPlan.priceCents, checkoutPlan.currency), " single payment for Lifetime Access"]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setCheckoutPlan(null),
							className: "p-1.5 rounded-lg text-[#8E9BB2] hover:text-white",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleCheckoutSubmit,
						className: "space-y-4",
						children: [
							paidPlans.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-xs font-medium text-[#CBD5EA]",
									children: "Selected Lifetime Plan"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-2 gap-2",
									children: paidPlans.map((pl) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setCheckoutPlan(pl),
										className: `py-2 px-3 rounded-xl border text-left text-xs transition-all ${checkoutPlan.id === pl.id ? "border-[#FF2E93] bg-[#FF2E93]/15 text-white shadow-[0_0_16px_rgba(255,46,147,0.25)]" : "border-white/10 bg-[#050711] text-[#8E9BB2]"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-semibold block",
											children: pl.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-[11px] text-[#00F5D4] tabular-nums",
											children: formatMoney(pl.priceCents, pl.currency)
										})]
									}, pl.id))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-xs font-medium text-[#CBD5EA]",
									children: "Payment Method"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 sm:grid-cols-4 gap-2",
									children: [paymentMethods.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setPaymentMethod(m.code),
										className: `py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all ${paymentMethod === m.code ? "border-[#00F5D4] bg-[#00F5D4]/15 text-[#00F5D4] shadow-[0_0_14px_rgba(0,245,212,0.25)]" : "border-white/10 bg-[#050711] text-[#8E9BB2] hover:border-white/25"}`,
										children: m.label
									}, m.id)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setPaymentMethod("STRIPE"),
										className: `py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all ${paymentMethod === "STRIPE" ? "border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]" : "border-white/10 bg-[#050711] text-[#8E9BB2] hover:border-white/25"}`,
										children: "Card / Stripe"
									})]
								})]
							}),
							selectedMethodObj && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `p-4 rounded-xl border space-y-2.5 ${getMethodNeonClasses(selectedMethodObj.code).card}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-white",
											children: selectedMethodObj.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `font-mono text-[11px] ${getMethodNeonClasses(selectedMethodObj.code).badge}`,
											children: selectedMethodObj.accountType
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 rounded-lg bg-black/45 border border-white/15 px-3 py-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
											className: "font-mono text-xs sm:text-sm text-[#00F5D4] break-all select-all",
											children: selectedMethodObj.accountValue
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => void handleCopyValue(`modal-${selectedMethodObj.id}`, selectedMethodObj.accountValue),
											className: "inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-white shrink-0",
											children: copiedId === `modal-${selectedMethodObj.id}` ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3 text-[#00F5D4]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copied" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copy" })] })
										})]
									}),
									selectedMethodObj.instructions && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-[#CBD5EA]",
										children: selectedMethodObj.instructions
									})
								]
							}),
							paymentMethod !== "STRIPE" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "text-xs font-medium text-[#CBD5EA]",
									children: "Transaction ID / TxHash / Sender Reference"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: gatewayTxId,
									onChange: (e) => setGatewayTxId(e.target.value),
									placeholder: "Enter your bKash/Nagad TrxID, Binance Pay Order ID, or TRC-20 TxHash",
									className: "w-full px-3.5 py-2.5 rounded-xl bg-[#050711] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#00F5D4]"
								})]
							}),
							checkoutMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `p-3 rounded-xl border text-xs space-y-2 ${checkoutMessage.ok ? "border-[#00F5D4]/45 bg-[#00F5D4]/10 text-[#A7F3D0]" : "border-rose-500/45 bg-rose-500/10 text-rose-200"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: checkoutMessage.text }), checkoutMessage.url && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
									href: checkoutMessage.url,
									target: "_blank",
									rel: "noopener noreferrer",
									className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00F5D4] text-[#050711] font-semibold hover:opacity-90",
									children: "Continue to Stripe Checkout"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-end gap-2.5 pt-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setCheckoutPlan(null),
									className: "px-4 py-2.5 rounded-xl text-xs border border-white/15 text-[#9AA8C7] hover:text-white",
									children: "Close"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: submittingCheckout,
									className: "px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF2E93] via-[#B78CFF] to-[#00F5D4] text-[#050711] shadow-[0_0_24px_rgba(0,245,212,0.3)] disabled:opacity-50",
									children: submittingCheckout ? "Submitting..." : "Submit Payment Order"
								})]
							})
						]
					})]
				})
			})
		]
	});
};
export { BillingDashboard };
