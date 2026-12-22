import { c as require_react, d as __toESM, i as isCapacitorNative, n as require_jsx_runtime, t as createLucideIcon } from "./createLucideIcon-BzT-_Zc8.js";
import { t as Bookmark } from "./bookmark-CuMSD4ZI.js";
import { B as Trash2, Et as Maximize2, Gt as EyeOff, Mt as LayoutGrid, Nt as Layers, Vt as FolderOpen, Wt as Eye, Y as SlidersVertical, an as CircleCheck, bt as Minimize2, cn as Check, ht as Palette, it as RotateCcw, j as X, kt as LoaderCircle, on as ChevronUp, qt as Download, sn as ChevronDown, yt as Monitor } from "./index-Cc46zSvl.js";
import { t as Image$1 } from "./image-DGvICgU4.js";
import { t as Share2 } from "./share-2-Dbhmzz7A.js";
import { t as Type } from "./type-J6T9VBNB.js";
import { t as ImagePlus } from "./image-plus-BeJBOHFx.js";
import { t as Upload } from "./upload-DUGrKpJ_.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var CircleAlert = createLucideIcon("circle-alert", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "8",
		y2: "12",
		key: "1pkeuh"
	}],
	["line", {
		x1: "12",
		x2: "12.01",
		y1: "16",
		y2: "16",
		key: "4dfq90"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Redo2 = createLucideIcon("redo-2", [["path", {
	d: "m15 14 5-5-5-5",
	key: "12vg1m"
}], ["path", {
	d: "M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13",
	key: "6uklza"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var TextAlignCenter = createLucideIcon("text-align-center", [
	["path", {
		d: "M21 5H3",
		key: "1fi0y6"
	}],
	["path", {
		d: "M17 12H7",
		key: "16if0g"
	}],
	["path", {
		d: "M19 19H5",
		key: "vjpgq2"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var TextAlignEnd = createLucideIcon("text-align-end", [
	["path", {
		d: "M21 5H3",
		key: "1fi0y6"
	}],
	["path", {
		d: "M21 12H9",
		key: "dn1m92"
	}],
	["path", {
		d: "M21 19H7",
		key: "4cu937"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var TextAlignStart = createLucideIcon("text-align-start", [
	["path", {
		d: "M21 5H3",
		key: "1fi0y6"
	}],
	["path", {
		d: "M15 12H3",
		key: "6jk70r"
	}],
	["path", {
		d: "M17 19H3",
		key: "z6ezky"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Undo2 = createLucideIcon("undo-2", [["path", {
	d: "M9 14 4 9l5-5",
	key: "102s5s"
}], ["path", {
	d: "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11",
	key: "f3b9sd"
}]]);
// src/components/RetroSms/AdvancedEffectsPanel.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var SliderRow = ({ label, value, min, max, step = 1, suffix = "", onChange }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
	className: "space-y-1 block",
	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex justify-between text-xs",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-neutral-300",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "font-mono tabular-nums text-neutral-400",
			children: [value, suffix]
		})]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		type: "range",
		min,
		max,
		step,
		value,
		onChange: (e) => onChange(Number(e.target.value)),
		className: "w-full accent-[#FF9900]"
	})]
});
var AdvancedEffectsPanel = ({ effects, onChange }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-semibold text-white",
						children: "Screen Geometry"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Width",
							value: effects.screenWidth,
							min: 280,
							max: 520,
							step: 4,
							suffix: "px",
							onChange: (screenWidth) => onChange({ screenWidth })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Height",
							value: effects.screenHeight,
							min: 280,
							max: 600,
							step: 4,
							suffix: "px",
							onChange: (screenHeight) => onChange({ screenHeight })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Inner Padding",
							value: effects.padding,
							min: 12,
							max: 56,
							suffix: "px",
							onChange: (padding) => onChange({ padding })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Corner Radius",
							value: effects.borderRadius,
							min: 0,
							max: 64,
							suffix: "px",
							onChange: (borderRadius) => onChange({ borderRadius })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "Vintage Curve Distortion",
						value: effects.vintageDistortion,
						min: 0,
						max: 100,
						suffix: "%",
						onChange: (vintageDistortion) => onChange({ vintageDistortion })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-3 border-t border-white/10 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-semibold text-white",
						children: "Retro Display Effects"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "Pixel Grid",
						value: effects.pixelGrid,
						min: 0,
						max: 100,
						suffix: "%",
						onChange: (pixelGrid) => onChange({ pixelGrid })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "Screen Texture / Vignette",
						value: effects.screenTexture,
						min: 0,
						max: 100,
						suffix: "%",
						onChange: (screenTexture) => onChange({ screenTexture })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "CRT Scanlines",
						value: effects.scanlines,
						min: 0,
						max: 100,
						suffix: "%",
						onChange: (scanlines) => onChange({ scanlines })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "Noise Grain",
						value: effects.noise,
						min: 0,
						max: 100,
						suffix: "%",
						onChange: (noise) => onChange({ noise })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "Text Shadow Depth",
						value: effects.textShadow,
						min: 0,
						max: 5,
						step: .5,
						suffix: "px",
						onChange: (textShadow) => onChange({ textShadow })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
						label: "Screen Glow",
						value: effects.screenGlow,
						min: 0,
						max: 100,
						suffix: "%",
						onChange: (screenGlow) => onChange({ screenGlow })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-3 border-t border-white/10 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-semibold text-white",
						children: "Tone & Perspective"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Brightness",
							value: effects.brightness,
							min: 55,
							max: 145,
							suffix: "%",
							onChange: (brightness) => onChange({ brightness })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Contrast",
							value: effects.contrast,
							min: 70,
							max: 155,
							suffix: "%",
							onChange: (contrast) => onChange({ contrast })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Tilt X",
							value: effects.perspectiveX,
							min: -16,
							max: 16,
							suffix: "°",
							onChange: (perspectiveX) => onChange({ perspectiveX })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRow, {
							label: "Tilt Y",
							value: effects.perspectiveY,
							min: -16,
							max: 16,
							suffix: "°",
							onChange: (perspectiveY) => onChange({ perspectiveY })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onChange({ blackBackdrop: !effects.blackBackdrop }),
						className: `w-full px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors min-h-[42px] ${effects.blackBackdrop ? "bg-[#FF9900]/14 border-[#FF9900]/65 text-white" : "bg-neutral-900 border-white/10 text-neutral-400"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Black Backdrop Around Screen" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-mono text-[11px]",
							children: effects.blackBackdrop ? "On" : "Transparent"
						})]
					}),
					effects.blackBackdrop && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-neutral-400 block",
							children: "Backdrop Color"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "color",
								value: /^#[0-9a-f]{6}$/i.test(effects.backdropColor) ? effects.backdropColor : "#000000",
								onChange: (e) => onChange({ backdropColor: e.target.value }),
								className: "w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: effects.backdropColor,
								onChange: (e) => onChange({ backdropColor: e.target.value }),
								className: "w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
							})]
						})]
					})
				]
			})
		]
	});
};
// node_modules/html-to-image/es/dom.js
var handler = Object.freeze(Object.create(null));
function readDOMProperty(target, key) {
	return Reflect.get(new Proxy(target == null ? target : Object(target), handler), key, target);
}
function copyDOMCollection(arrayLike) {
	const arr = [];
	for (let i = 0, l = readDOMProperty(arrayLike, "length"); i < l; i++) arr.push(readDOMProperty(arrayLike, i));
	return arr;
}
function readDOMMethod(target, key) {
	const method = readDOMProperty(target, key);
	return ((...args) => Reflect.apply(method, target, args));
}
function readOptionalDOMProperty(target, key) {
	return target == null ? void 0 : readDOMProperty(target, key);
}
function readOptionalDOMMethod(target, key) {
	return target == null ? void 0 : readDOMMethod(target, key);
}
function hasDOMProperty(key, target) {
	return Reflect.has(new Proxy(target, handler), key);
}
function writeDOMProperty(target, key, value) {
	if (!Reflect.set(new Proxy(target, handler), key, value, target)) throw new TypeError("Cannot assign a DOM property");
	return value;
}
// node_modules/html-to-image/es/apply-style.js
function applyStyle(node, options) {
	const style = readDOMProperty(node, "style");
	if (options.backgroundColor) writeDOMProperty(style, "backgroundColor", options.backgroundColor);
	if (options.width != null) writeDOMProperty(style, "width", `${options.width}px`);
	if (options.height != null) writeDOMProperty(style, "height", `${options.height}px`);
	const manual = options.style;
	if (manual != null) Object.keys(manual).forEach((key) => {
		writeDOMProperty(style, key, manual[key]);
	});
	return node;
}
// node_modules/html-to-image/es/style-serialization.js
var family = (name) => /^(?:mask(?:-|$)|-webkit-mask(?:-|$))/.test(name);
var borderInitial = [
	["mask-border-source", "none"],
	["mask-border-slice", "0"],
	["mask-border-width", "auto"],
	["mask-border-outset", "0"],
	["mask-border-repeat", "stretch"],
	["mask-border-mode", "alpha"],
	["-webkit-mask-box-image-source", "none"],
	["-webkit-mask-box-image-slice", "0"],
	["-webkit-mask-box-image-width", "auto"],
	["-webkit-mask-box-image-outset", "0"],
	["-webkit-mask-box-image-repeat", "stretch"]
];
function boundaries$1(text, characters) {
	const result = [];
	let quote = "", comment = false, round = 0, square = 0, curly = 0;
	for (let i = 0; i < text.length; i += 1) {
		const c = text[i], next = text[i + 1];
		if (comment) {
			if (c === "*" && next === "/") {
				comment = false;
				i += 1;
			}
			continue;
		}
		if (c === "\\") {
			i += 1;
			continue;
		}
		if (quote) {
			if (c === quote) quote = "";
			continue;
		}
		if (c === "/" && next === "*") {
			comment = true;
			i += 1;
			continue;
		}
		if (c === "\"" || c === "'") {
			quote = c;
			continue;
		}
		if (!round && !square && !curly && characters.includes(c)) result.push(i);
		if (c === "(") round += 1;
		if (c === ")") round -= 1;
		if (c === "[") square += 1;
		if (c === "]") square -= 1;
		if (c === "{") curly += 1;
		if (c === "}") curly -= 1;
	}
	return quote || comment || round || square || curly ? void 0 : result;
}
function replaceDeclarations(text, spans, declarations) {
	for (let i = spans.length - 1; i >= 0; i -= 1) {
		const { start, end } = spans[i];
		text = text.slice(0, start) + (i === 0 ? declarations : "") + text.slice(end);
	}
	return spans.length ? text : text + declarations;
}
/** Repair only mask-family serialization; other declaration bytes stay in place. */
function serializeMaskStyle(style, native) {
	var _a;
	if (!borderInitial.some(([name, initial]) => {
		const value = readDOMMethod(style, "getPropertyValue")(name);
		return value && value !== initial;
	})) return native;
	const declared = copyDOMCollection(style);
	if (declared.includes("all")) return native;
	const marks = boundaries$1(native, ";");
	if (!marks) return native;
	const spans = [];
	let start = 0;
	for (let i = 0; i <= marks.length; i += 1) {
		const end = i < marks.length ? marks[i] : native.length;
		const text = native.slice(start, end);
		const colon = (_a = boundaries$1(text, ":")) === null || _a === void 0 ? void 0 : _a[0];
		const name = colon == null ? "" : text.slice(0, colon).trim().toLowerCase();
		if (name === "all" || family(name) && /\b(?:var|attr|env)\s*\(/i.test(text)) return native;
		if (family(name)) spans.push({
			start,
			end: end < native.length ? end + 1 : end
		});
		start = end + 1;
	}
	const declarations = [];
	const names = declared.filter(family);
	for (let i = 0; i < names.length; i += 1) {
		const name = names[i];
		if ([
			"mask",
			"-webkit-mask",
			"mask-border",
			"-webkit-mask-box-image"
		].includes(name)) return native;
		const value = readDOMMethod(style, "getPropertyValue")(name);
		if (!value || /\b(?:var|attr|env)\s*\(/i.test(value)) return native;
		const priority = readDOMMethod(style, "getPropertyPriority")(name);
		declarations.push(`${name}:${value}${priority ? "!important" : ""};`);
	}
	if (!declarations.length) return native;
	return replaceDeclarations(native, spans, declarations.join(""));
}
var cornerFamily = /^(?:corner(?:-[a-z]+)*|border(?:-[a-z]+)*-radius)$/;
var cornerLonghand = /^(?:border-(?:top-(?:left|right)|bottom-(?:left|right)|(?:start|end)-(?:start|end))-radius|corner-(?:top-(?:left|right)|bottom-(?:left|right)|(?:start|end)-(?:start|end))-shape)$/;
function rejectsCornerShorthand(name, value) {
	return name.startsWith("corner") && !name.endsWith("-shape") && value !== "normal" && !readDOMMethod(CSS, "supports")(name, value.replace(/\s*!important\s*$/i, ""));
}
/** Keep the typed corner declarations when CSSOM emits an unparseable shorthand. */
function serializeCornerStyle(style, native) {
	var _a;
	const corners = native.matchAll(/(?:^|;)\s*(corner(?:-[a-z]+)*)\s*:([^;]*)/gi);
	if (!Array.from(corners).some(([, name, value]) => rejectsCornerShorthand(name.toLowerCase(), value.trim()))) return native;
	const marks = boundaries$1(native, ";");
	if (!marks) return native;
	const spans = [];
	let start = 0;
	let rejected = false;
	for (let i = 0; i <= marks.length; i += 1) {
		const end = i < marks.length ? marks[i] : native.length;
		const text = native.slice(start, end);
		const colon = (_a = boundaries$1(text, ":")) === null || _a === void 0 ? void 0 : _a[0];
		const name = colon == null ? "" : text.slice(0, colon).trim().toLowerCase();
		if (name === "all") return native;
		if (colon != null && cornerFamily.test(name)) {
			const value = text.slice(colon + 1).trim();
			if (!cornerLonghand.test(name) && /\b(?:var|attr|env)\s*\(/i.test(value)) return native;
			rejected || (rejected = rejectsCornerShorthand(name, value));
			spans.push({
				start,
				end: end < native.length ? end + 1 : end
			});
		}
		start = end + 1;
	}
	if (!rejected) return native;
	const get = readDOMMethod(style, "getPropertyValue");
	const priority = readDOMMethod(style, "getPropertyPriority");
	const declarations = copyDOMCollection(style).filter((name) => cornerLonghand.test(name) && get(name)).map((name) => `${name}:${get(name)}${priority(name) ? "!important" : ""};`).join("");
	return declarations ? replaceDeclarations(native, spans, declarations) : native;
}
function serializeStyle(style, native = readDOMProperty(style, "cssText")) {
	return serializeCornerStyle(style, serializeMaskStyle(style, native));
}
/** Preserve native rule structure and unrelated declarations in nested rules. */
function serializeStyleRule(rule) {
	var _a;
	let text = readDOMProperty(rule, "cssText");
	const brace = (_a = boundaries$1(text, "{")) === null || _a === void 0 ? void 0 : _a[0];
	let cursor = brace == null ? 0 : brace + 1;
	if (hasDOMProperty("style", rule)) {
		const style = readDOMProperty(rule, "style");
		const before = readDOMProperty(style, "cssText");
		const after = serializeStyle(style);
		if (before) {
			const at = text.indexOf(before, cursor);
			if (at < 0) return text;
			text = text.slice(0, at) + after + text.slice(at + before.length);
			cursor = at + after.length;
		}
	}
	if (hasDOMProperty("cssRules", rule)) {
		const children = copyDOMCollection(readDOMProperty(rule, "cssRules"));
		for (let i = 0; i < children.length; i += 1) {
			const before = readDOMProperty(children[i], "cssText");
			const after = serializeStyleRule(children[i]);
			const at = text.indexOf(before, cursor);
			if (at < 0) return text;
			text = text.slice(0, at) + after + text.slice(at + before.length);
			cursor = at + after.length;
		}
	}
	return text;
}
function serializeStyleRules(rules) {
	return copyDOMCollection(rules).map(serializeStyleRule).join("\n");
}
function preserveStyleAttributes(root) {
	const elements = [root, ...copyDOMCollection(readDOMMethod(root, "querySelectorAll")("[style]"))];
	for (let i = 0; i < elements.length; i += 1) {
		const node = elements[i];
		if (!hasDOMProperty("style", node)) continue;
		const style = readDOMProperty(node, "style");
		const native = readDOMMethod(node, "getAttribute")("style");
		if (native == null) continue;
		const serialized = serializeStyle(style, native);
		if (serialized !== native) readDOMMethod(node, "setAttribute")("style", serialized);
	}
}
// node_modules/html-to-image/es/css-animation-snapshots.js
var fields = [
	"animation-name",
	"animation-duration",
	"animation-delay",
	"animation-play-state",
	"animation-iteration-count",
	"animation-direction",
	"animation-fill-mode",
	"animation-timing-function"
];
var serial = 0;
var unsupported = Object.freeze({ kind: "unsupported-css-animation" });
var reject = () => {
	throw unsupported;
};
var get = (prototype, key, receiver) => {
	var _a;
	const getter = (_a = Object.getOwnPropertyDescriptor(prototype, key)) === null || _a === void 0 ? void 0 : _a.get;
	return getter ? Reflect.apply(getter, receiver, []) : void 0;
};
var property$1 = (style, name) => readDOMMethod(style, "getPropertyValue")(name);
var inline = (copy) => readDOMProperty(copy, "style");
function values(style) {
	const result = {};
	fields.forEach((name) => {
		result[name] = {
			value: String(property$1(style, name)),
			priority: String(readDOMMethod(style, "getPropertyPriority")(name))
		};
	});
	return result;
}
function time(value) {
	const match = /^([-+]?(?:\d+\.?\d*|\.\d+))(ms|s)$/.exec(value);
	if (!match) return reject();
	const result = Number(match[1]) * (match[2] === "s" ? 1e3 : 1);
	return Number.isFinite(result) ? result : reject();
}
function fieldValue(field, value) {
	if (!value || /\b(?:var|env)\(/i.test(value) || /^(?:inherit|initial|unset|revert|revert-layer)$/i.test(value) || value.includes(",")) return reject();
	if (field === "animation-duration" || field === "animation-delay") time(value);
	return value;
}
function selector$1(value) {
	if (value.includes("\\")) return reject();
	let pseudo = null;
	if (value.endsWith("::before")) pseudo = "::before";
	else if (value.endsWith("::after")) pseudo = "::after";
	const base = pseudo ? value.slice(0, -pseudo.length) : value;
	const parts = [];
	let part = "";
	let quote = "";
	let bracket = 0;
	let paren = 0;
	for (let index = 0; index < base.length; index += 1) {
		const char = base[index];
		if (quote) {
			part += char;
			if (char === quote) quote = "";
			continue;
		}
		if (char === "\"" || char === "'") {
			quote = char;
			part += char;
			continue;
		}
		if (char === "[") bracket += 1;
		if (char === "]") bracket -= 1;
		if (!bracket && char === "(") paren += 1;
		if (!bracket && char === ")") paren -= 1;
		if (!bracket && !paren && char === ",") return reject();
		if (!bracket && !paren && /[\s>+~]/.test(char)) {
			if (part) parts.push(part);
			part = "";
			continue;
		}
		part += char;
	}
	if (part) parts.push(part);
	if (quote || bracket || paren || !parts.length) return reject();
	parts.forEach((compound) => {
		var _a;
		const masked = compound.replace(/\[([^\]]+)\]/g, (_text, body) => {
			var _a;
			const attribute = (_a = /^\s*([\w-]+)/.exec(body)) === null || _a === void 0 ? void 0 : _a[1];
			if (!attribute || attribute.toLowerCase() === "style") return reject();
			return ".attribute";
		}).replace(/:not\(\.attribute\)/g, "");
		if (!/^(?:[A-Za-z][\w-]*|\*)?(?:[.#][\w-]+)*$/.test(masked)) return reject();
		const type = (_a = /^[A-Za-z][\w-]*/.exec(masked)) === null || _a === void 0 ? void 0 : _a[0];
		if (type && type !== type.toLowerCase()) return reject();
		if ((type === null || type === void 0 ? void 0 : type.toLowerCase()) === "style" || !type && !/[.#]/.test(masked)) return reject();
	});
	return {
		base,
		pseudo
	};
}
function parse$1(text) {
	if (text.includes("\\")) return reject();
	if (/@(?:import|layer|supports|media|property|scope|container|namespace|starting-style|font-face)\b/i.test(text)) return reject();
	const doc = readDOMMethod(readDOMProperty(document, "implementation"), "createHTMLDocument")();
	const parser = readDOMMethod(doc, "createElement")("style");
	writeDOMProperty(parser, "textContent", text);
	readDOMMethod(readDOMProperty(doc, "head"), "append")(parser);
	try {
		const sheet = readDOMProperty(parser, "sheet");
		if (!sheet) return reject();
		const result = [];
		Array.from(readDOMProperty(sheet, "cssRules")).forEach((rule) => {
			var _a;
			if (readDOMProperty(rule, "type") === CSSRule.KEYFRAMES_RULE) {
				const keyframes = rule;
				Array.from(readDOMProperty(keyframes, "cssRules")).forEach((frame) => {
					const style = readDOMProperty(frame, "style");
					if (!/^translateX\([-+]?(?:\d+\.?\d*|\.\d+)px\)$/.test(property$1(style, "transform")) || Array.from(style).some((name) => name !== "transform")) return reject();
				});
				result.push({
					kind: "keyframes",
					name: String(readDOMProperty(keyframes, "name")),
					text: String(readDOMProperty(rule, "cssText")),
					selector: "",
					base: "",
					pseudo: null,
					values: {}
				});
				return;
			}
			if (readDOMProperty(rule, "type") !== CSSRule.STYLE_RULE) return reject();
			const styleRule = rule;
			if ((_a = readDOMProperty(styleRule, "cssRules")) === null || _a === void 0 ? void 0 : _a.length) return reject();
			const style = readDOMProperty(styleRule, "style");
			if (property$1(style, "all")) return reject();
			const sel = String(readDOMProperty(styleRule, "selectorText")), parsed = selector$1(sel);
			const declarations = {};
			fields.forEach((field) => {
				const value = property$1(style, field);
				if (value) declarations[field] = {
					value: fieldValue(field, String(value)),
					priority: String(readDOMMethod(style, "getPropertyPriority")(field))
				};
			});
			result.push(Object.assign(Object.assign({
				kind: "style",
				selector: sel
			}, parsed), {
				values: declarations,
				text: String(readDOMProperty(rule, "cssText")),
				name: ""
			}));
		});
		return result;
	} finally {
		readDOMMethod(parser, "remove")();
	}
}
function stylesheetLink(node) {
	return String(readDOMMethod(node, "getAttribute")("rel") || "").toLowerCase().split(/[\t\n\f\r ]+/).includes("stylesheet");
}
function sheetText(node) {
	const tag = readDOMProperty(node, "localName");
	const media = readDOMMethod(node, "getAttribute")("media");
	const type = readDOMMethod(node, "getAttribute")("type");
	if (media && media.trim() !== "all" || type && type.trim().toLowerCase() !== "text/css") return reject();
	if (readDOMProperty(node, "disabled")) return reject();
	if (tag === "style") return String(readDOMProperty(node, "textContent") || "");
	if (tag !== "link" || !stylesheetLink(node)) return reject();
	const href = readDOMMethod(node, "getAttribute")("href") || "";
	if (/[?#]/.test(href)) return reject();
	const match = /^data:text\/css(?:;charset=utf-8)?,([\s\S]*)$/i.exec(href);
	if (!match) return reject();
	const text = decodeURIComponent(match[1]);
	if (!/;charset=utf-8,/i.test(href) && Array.from(text).some((char) => char.charCodeAt(0) > 127)) return reject();
	return text;
}
function readSnapshot(animation, effect, pseudo) {
	const name = get(CSSAnimation.prototype, "animationName", animation);
	const timing = readDOMMethod(effect, "getTiming")();
	const computed = readDOMMethod(effect, "getComputedTiming")();
	const rawFrames = readDOMMethod(effect, "getKeyframes")();
	const duration = readDOMProperty(timing, "duration"), delay = readDOMProperty(timing, "delay");
	const current = readDOMProperty(animation, "currentTime");
	const progress = readDOMProperty(computed, "progress");
	if (!name || typeof current !== "number" || !Number.isFinite(current) || typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0 || typeof delay !== "number" || !Number.isFinite(delay) || progress == null || progress <= 0 || progress >= 1 || readDOMProperty(timing, "direction") !== "normal" || readDOMProperty(timing, "iterations") !== 1 || readDOMProperty(timing, "iterationStart") !== 0 || readDOMProperty(timing, "endDelay") !== 0 || readDOMProperty(timing, "easing") !== "linear" || get(KeyframeEffect.prototype, "composite", effect) !== "replace") return reject();
	const frames = [];
	for (let i = 0; i < readDOMProperty(rawFrames, "length"); i += 1) {
		const raw = readDOMProperty(rawFrames, i);
		const offset = readDOMProperty(raw, "computedOffset"), transform = readDOMProperty(raw, "transform");
		if (Object.keys(raw).some((key) => ![
			"offset",
			"computedOffset",
			"easing",
			"composite",
			"transform"
		].includes(key)) || typeof offset !== "number" || !Number.isFinite(offset) || typeof transform !== "string" || !/^translateX\([-+]?(?:\d+\.?\d*|\.\d+)px\)$/.test(transform) || readDOMProperty(raw, "easing") !== "linear" || !["auto", "replace"].includes(String(readDOMProperty(raw, "composite")))) return reject();
		frames.push({
			offset,
			transform
		});
	}
	if (frames.some((frame, index) => index > 0 && frame.offset <= frames[index - 1].offset) || !frames.some((frame) => frame.offset === 0) || !frames.some((frame) => frame.offset === 1)) return reject();
	return {
		name: String(name),
		pseudo,
		time: current,
		duration,
		delay,
		fill: String(readDOMProperty(timing, "fill")),
		frames
	};
}
function path$1(root, target) {
	const result = [];
	let current = target;
	const visited = /* @__PURE__ */ new Set();
	while (current !== root) {
		if (visited.has(current)) return reject();
		visited.add(current);
		const parent = get(Node.prototype, "parentElement", current);
		if (!parent) return reject();
		result.unshift(copyDOMCollection(get(Element.prototype, "children", parent)).indexOf(current));
		current = parent;
	}
	return result;
}
function at(root, indices) {
	let current = root;
	indices.forEach((index) => {
		var _a;
		const child = (_a = get(Element.prototype, "children", current)) === null || _a === void 0 ? void 0 : _a[index];
		if (!child) return reject();
		current = child;
	});
	return current;
}
function literalCopy(svg, privateNonce) {
	const html = get(Element.prototype, "outerHTML", svg);
	if (html == null || /\sis\s*=/i.test(html)) return reject();
	const literals = [];
	const pending = [{
		node: svg,
		parent: -1
	}];
	while (pending.length) {
		const { node, parent } = pending.pop();
		const type = get(Node.prototype, "nodeType", node);
		if (type === Node.TEXT_NODE) {
			const text = get(Node.prototype, "nodeValue", node);
			if (text.includes(privateNonce) || /\battr\(\s*style\b/i.test(text)) return reject();
			literals.push({
				parent,
				text
			});
			continue;
		}
		if (type !== Node.ELEMENT_NODE) return reject();
		const element = node;
		const namespace = get(Element.prototype, "namespaceURI", element);
		const local = get(Element.prototype, "localName", element);
		if (!["http://www.w3.org/1999/xhtml", "http://www.w3.org/2000/svg"].includes(namespace || "") || local.includes("-") || ["template", "script"].includes(local.toLowerCase())) return reject();
		const prefix = get(Element.prototype, "prefix", element);
		const attributes = [];
		copyDOMCollection(get(Element.prototype, "attributes", element)).forEach((attr) => {
			const localName = get(Attr.prototype, "localName", attr);
			const attrPrefix = get(Attr.prototype, "prefix", attr);
			if (localName === "is" && !attrPrefix) return reject();
			const attrNamespace = get(Attr.prototype, "namespaceURI", attr);
			const raw = get(Attr.prototype, "value", attr);
			if (raw.includes(privateNonce) || /\battr\(\s*style\b/i.test(raw)) return reject();
			const value = localName === "style" && !attrPrefix && !attrNamespace && hasDOMProperty("style", element) ? serializeStyle(inline(element), raw) : raw;
			if (value.includes(privateNonce) || /\battr\(\s*style\b/i.test(value)) return reject();
			attributes.push({
				namespace: attrNamespace,
				name: attrPrefix ? `${attrPrefix}:${localName}` : localName,
				value
			});
		});
		const index = literals.length;
		literals.push({
			parent,
			namespace,
			name: prefix ? `${prefix}:${local}` : local,
			attributes
		});
		const children = get(Node.prototype, "childNodes", node);
		for (let i = children.length - 1; i >= 0; i -= 1) pending.push({
			node: children[i],
			parent: index
		});
	}
	const doc = readDOMMethod(readDOMProperty(document, "implementation"), "createHTMLDocument")();
	const baseURI = String(readDOMProperty(get(Node.prototype, "ownerDocument", svg), "baseURI"));
	const base = readDOMMethod(doc, "createElement")("base");
	readDOMMethod(base, "setAttribute")("href", baseURI);
	readDOMMethod(readDOMProperty(doc, "head"), "append")(base);
	const copies = [];
	literals.forEach((literal) => {
		let copy;
		if ("text" in literal) copy = readDOMMethod(doc, "createTextNode")(literal.text);
		else {
			const element = readDOMMethod(doc, "createElementNS")(literal.namespace, literal.name);
			literal.attributes.forEach((attr) => readDOMMethod(element, "setAttributeNS")(attr.namespace, attr.name, attr.value));
			copy = element;
		}
		copies.push(copy);
		if (literal.parent >= 0) readDOMMethod(copies[literal.parent], "appendChild")(copy);
	});
	return copies[0];
}
var CSSAnimationSnapshots = class {
	constructor() {
		this.sheets = [];
		this.blocked = false;
		this.prepared = false;
		this.closed = false;
	}
	rememberStylesheet(source, copy) {
		if (this.closed) return;
		const tag = readDOMProperty(source, "localName");
		if (tag !== "style" && tag !== "link") return;
		if (tag === "link" && !stylesheetLink(source)) return;
		try {
			this.sheets.push({
				copy,
				text: sheetText(source)
			});
		} catch (_a) {
			this.blocked = true;
		}
	}
	observe(source, copy, style, selected, pseudo = null) {
		var _a, _b;
		if (this.closed) return;
		if (!property$1(style, "animation-name") || property$1(style, "animation-name") === "none") return;
		try {
			if (selected != null || readDOMProperty(source, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || readDOMProperty(source, "localName") !== readDOMProperty(copy, "localName") || readDOMProperty(source, "localName").includes("-") || readDOMProperty(source, "localName") === "form" || readDOMMethod(source, "getRootNode")() !== readDOMProperty(source, "ownerDocument") || readDOMProperty(source, "assignedSlot") || typeof CSSAnimation === "undefined" || !((_a = Object.getOwnPropertyDescriptor(KeyframeEffect.prototype, "target")) === null || _a === void 0 ? void 0 : _a.get) || !((_b = Object.getOwnPropertyDescriptor(KeyframeEffect.prototype, "pseudoElement")) === null || _b === void 0 ? void 0 : _b.get)) return reject();
			const animations = readDOMMethod(source, "getAnimations")({ subtree: true });
			let found;
			for (let i = 0; i < readDOMProperty(animations, "length"); i += 1) {
				const animation = readDOMProperty(animations, i), effect = readDOMProperty(animation, "effect");
				if (!effect || get(KeyframeEffect.prototype, "target", effect) !== source || get(KeyframeEffect.prototype, "pseudoElement", effect) !== pseudo) continue;
				if (found) return reject();
				found = readSnapshot(animation, effect, pseudo);
			}
			if (!found) return;
			if (this.target) return reject();
			this.target = {
				copy,
				snapshot: found,
				sourceTransform: String(property$1(style, "transform"))
			};
		} catch (_c) {
			this.blocked = true;
		}
	}
	rememberPseudo(copy, pseudo, helper, helperSelector) {
		var _a;
		if (this.closed) return;
		if (((_a = this.target) === null || _a === void 0 ? void 0 : _a.copy) !== copy || this.target.snapshot.pseudo !== pseudo) return;
		this.target.helper = helper;
		this.target.helperSelector = helperSelector;
	}
	sealBaseline(copy) {
		if (this.closed) return;
		const target = this.target;
		if (!target || target.copy !== copy) return;
		try {
			if (target.snapshot.pseudo) {
				if (!target.helper) return reject();
				target.helperText = String(readDOMProperty(target.helper, "textContent") || "");
				target.helperRules = parse$1(target.helperText);
				const rule = target.helperRules.find((r) => r.selector === target.helperSelector);
				if (!rule || fields.some((field) => !rule.values[field])) return reject();
				target.baseline = rule.values;
			} else {
				if (property$1(inline(copy), "transform") !== target.sourceTransform) return reject();
				target.baseline = values(inline(copy));
				if (fields.some((field) => !target.baseline[field].value)) return reject();
			}
		} catch (_a) {
			this.blocked = true;
		}
	}
	prepareSources(root, sourceOf) {
		const target = this.target;
		if (this.closed || this.blocked || !target) return;
		try {
			const source = sourceOf(target.copy);
			if (!source || !target.baseline) return reject();
			const candidates = /* @__PURE__ */ new Map();
			this.sheets.forEach((sheet) => {
				sheet.rules = parse$1(sheet.text);
				sheet.rules.forEach((rule) => {
					if (rule.kind === "keyframes") {
						if (rule.name !== target.snapshot.name) return reject();
						return;
					}
					if (rule.pseudo !== target.snapshot.pseudo || !Object.keys(rule.values).length) return;
					if (!readDOMMethod(source, "matches")(rule.base)) return reject();
					fields.forEach((field) => {
						const declaration = rule.values[field];
						if (!declaration) return;
						const value = declaration.value;
						if (field === "animation-name" && value !== target.snapshot.name && value !== "none") return reject();
						const canonical = field === "animation-duration" || field === "animation-delay" ? String(time(value)) : value;
						if (candidates.has(field) && candidates.get(field) !== canonical) return reject();
						candidates.set(field, canonical);
					});
				});
			});
			if (!readDOMMethod(root, "contains")(target.copy)) return reject();
			this.prepared = true;
		} catch (_a) {
			this.blocked = true;
		}
	}
	get eligible() {
		return !this.closed && !!this.target && !this.blocked && this.prepared;
	}
	transform(svg, check) {
		check();
		try {
			if (!this.eligible) return void 0;
			let result;
			try {
				result = this.makeCopy(svg);
			} catch (_a) {}
			check();
			return result;
		} finally {
			this.clear();
		}
	}
	makeCopy(svg) {
		const target = this.target;
		const dto = target.snapshot, baseline = target.baseline;
		if (copyDOMCollection(readDOMProperty(svg, "children")).some((n) => readDOMProperty(n, "localName") === "style")) return reject();
		const fo = copyDOMCollection(readDOMProperty(svg, "children")).find((n) => readDOMProperty(n, "localName") === "foreignObject");
		const root = fo && readDOMProperty(fo, "firstElementChild");
		if (!root || !readDOMMethod(root, "contains")(target.copy)) return reject();
		const targetPath = path$1(root, target.copy);
		const nonce = `hti_animation_${serial++}_${Math.random().toString(36).slice(2)}`;
		const prefix = `--${nonce}-`, name = `${nonce}_frames`;
		const privateField = (field) => prefix + field.slice(10);
		const snapshot = {
			"animation-name": name,
			"animation-duration": `${dto.duration}ms`,
			"animation-delay": `${dto.delay - dto.time}ms`,
			"animation-play-state": "paused",
			"animation-iteration-count": "1",
			"animation-direction": "normal",
			"animation-fill-mode": dto.fill,
			"animation-timing-function": "linear"
		};
		const mapped = (field, value, unchanged) => {
			if (field === "animation-name" && value === "none") return "none";
			if (unchanged) return snapshot[field];
			if (field === "animation-delay") {
				time(value);
				return value;
			}
			if (field === "animation-play-state" && value === "paused") return value;
			if (field === "animation-duration" && time(value) === dto.duration) return value;
			return reject();
		};
		const mirrored = [], seen = /* @__PURE__ */ new Set();
		copyDOMCollection(readDOMMethod(root, "querySelectorAll")("style,link")).forEach((copy) => {
			if (readDOMProperty(copy, "localName") === "link" && !stylesheetLink(copy)) return;
			const text = sheetText(copy);
			if (text.includes(prefix) || text.includes(name)) return reject();
			const rules = parse$1(text), owner = this.sheets.find((sheet) => sheet.copy === copy);
			const initial = (owner === null || owner === void 0 ? void 0 : owner.rules) || (copy === target.helper ? target.helperRules : void 0);
			if (initial && (initial.length !== rules.length || initial.some((r, i) => r.kind !== rules[i].kind || r.selector !== rules[i].selector))) return reject();
			seen.add(copy);
			rules.forEach((rule, index) => {
				const original = initial === null || initial === void 0 ? void 0 : initial[index];
				if (rule.kind === "keyframes") {
					if (!original || original.text !== rule.text || rule.name !== dto.name) return reject();
					return;
				}
				if (original && fields.some((field) => original.values[field] && !rule.values[field])) return reject();
				if (rule.pseudo !== dto.pseudo) return;
				if (original && Object.keys(rule.values).length && !readDOMMethod(target.copy, "matches")(rule.base)) return reject();
				if (!readDOMMethod(target.copy, "matches")(rule.base)) return;
				const declarations = [];
				fields.forEach((field) => {
					const item = rule.values[field];
					if (!item) return;
					const prior = original === null || original === void 0 ? void 0 : original.values[field];
					const unchanged = !!prior && prior.value === item.value && prior.priority === item.priority;
					declarations.push(`${privateField(field)}:${mapped(field, item.value, unchanged)}${item.priority ? "!important" : ""};`);
				});
				if (declarations.length) mirrored.push(`${rule.selector}{${declarations.join("")}}`);
			});
		});
		if (this.sheets.some((sheet) => !seen.has(sheet.copy)) || target.helper && !seen.has(target.helper)) return reject();
		if (dto.pseudo && (!target.helperSelector || !readDOMMethod(target.copy, "matches")(selector$1(target.helperSelector).base))) return reject();
		const inlineValues = dto.pseudo ? void 0 : values(inline(target.copy));
		const finalInline = {};
		if (inlineValues) fields.forEach((field) => {
			const item = inlineValues[field], prior = baseline[field];
			fieldValue(field, item.value);
			finalInline[field] = {
				value: mapped(field, item.value, item.value === prior.value && item.priority === prior.priority),
				priority: item.priority
			};
		});
		const keyframes = `@keyframes ${name}{${dto.frames.map((f) => `${f.offset * 100}%{transform:${f.transform};animation-timing-function:linear;}`).join("")}}`;
		const targetSelector = `:root>foreignObject>${["*:nth-child(1)", ...targetPath.map((i) => `*:nth-child(${i + 1})`)].join(">")}`;
		const important = dto.pseudo ? `@layer ${nonce}{${targetSelector}${dto.pseudo}{${fields.map((field) => `${field}:var(${privateField(field)})!important;`).join("")}}}` : "";
		const copy = literalCopy(svg, nonce);
		const doc = get(Node.prototype, "ownerDocument", copy);
		const copiedTarget = at(readDOMProperty(copyDOMCollection(readDOMProperty(copy, "children")).find((n) => readDOMProperty(n, "localName") === "foreignObject"), "firstElementChild"), targetPath);
		if (inlineValues) {
			const style = inline(copiedTarget);
			fields.forEach((field) => readDOMMethod(style, "setProperty")(privateField(field), finalInline[field].value, finalInline[field].priority));
			fields.forEach((field) => readDOMMethod(style, "setProperty")(field, `var(${privateField(field)})`, "important"));
		}
		const style = readDOMMethod(doc, "createElementNS")("http://www.w3.org/2000/svg", "style");
		writeDOMProperty(style, "textContent", `${important}\n${keyframes}\n${mirrored.join("\n")}`);
		readDOMMethod(copy, "insertBefore")(style, readDOMProperty(copy, "firstChild"));
		return copy;
	}
	clear() {
		this.closed = true;
		this.target = void 0;
		this.sheets = [];
		this.prepared = false;
		this.blocked = true;
	}
};
// node_modules/html-to-image/es/resource-loader.js
async function resolveWithAbort(resolver, request, context) {
	const { signal } = context;
	let abort;
	const cancelled = new Promise((resolve, reject) => {
		abort = () => reject(signal.reason);
		signal.addEventListener("abort", abort, { once: true });
		if (signal.aborted) abort();
	});
	const pending = Promise.resolve().then(() => {
		if (signal.aborted) throw signal.reason;
		return resolver(request, context);
	});
	try {
		return await Promise.race([pending, cancelled]);
	} finally {
		signal.removeEventListener("abort", abort);
	}
}
var ResourceResolverError = class ResourceResolverError extends Error {
	constructor(cause) {
		super("Custom resource resolver failed");
		this.cause = cause;
		this.name = "ResourceResolverError";
		Object.setPrototypeOf(this, ResourceResolverError.prototype);
	}
};
var ResourceFetchError = class ResourceFetchError extends Error {
	constructor(message, status) {
		super(message);
		this.status = status;
		Object.setPrototypeOf(this, ResourceFetchError.prototype);
	}
};
function errorMessage(error) {
	return error instanceof Error ? error.message : String(error);
}
function firstMediaType(type) {
	let quoted = false;
	let escaped = false;
	for (let i = 0; i < type.length; i += 1) {
		const char = type[i];
		if (escaped) escaped = false;
		else if (quoted && char === "\\") escaped = true;
		else if (char === "\"") quoted = !quoted;
		else if (char === "," && !quoted) return type.slice(0, i).trim();
	}
	return type;
}
function blobToDataURL(blob) {
	return new Promise((resolve, reject) => {
		const mediaType = firstMediaType(blob.type);
		const readable = mediaType === blob.type ? blob : blob.slice(0, blob.size, mediaType);
		const reader = new FileReader();
		reader.onerror = () => reject(reader.error);
		reader.onload = () => resolve(reader.result);
		reader.readAsDataURL(readable);
	});
}
var ResourceLoader = class {
	constructor(options, context, warn = () => {}) {
		this.options = options;
		this.context = context;
		this.warn = warn;
		this.pending = /* @__PURE__ */ new Map();
		this.responseURLs = /* @__PURE__ */ new Map();
		this.customResponses = /* @__PURE__ */ new Set();
	}
	reportFailure(resource, kind, error, fallback, { reason = "unavailable", prefix = "" } = {}) {
		var _a, _b;
		const { signal } = this.context;
		if (signal.aborted) throw signal.reason;
		const status = error instanceof ResourceFetchError ? error.status : void 0;
		if (error instanceof ResourceFetchError) reason = status === void 0 ? "network" : "http";
		if (error instanceof ResourceResolverError) {
			reason = "resolver";
			error = error.cause;
		}
		this.warn(Object.freeze(Object.assign(Object.assign({
			code: "resource-error",
			resource: (_b = (_a = /^data:[^;,]{0,80}/i.exec(resource)) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : resource,
			kind,
			reason
		}, status === void 0 ? {} : { status }), {
			fallback,
			message: prefix + errorMessage(error)
		})));
	}
	key(url, kind, contentType) {
		const identity = this.options.includeQueryParams === false ? url.replace(/\?.*/, "") : url;
		return JSON.stringify([
			identity,
			kind,
			contentType
		]);
	}
	responseURL(url, kind, contentType) {
		return this.responseURLs.get(this.key(url, kind, contentType)) || url;
	}
	isCustomResponse(url, kind, contentType) {
		return this.customResponses.has(this.key(url, kind, contentType));
	}
	load(url, kind, contentType) {
		const key = this.key(url, kind, contentType);
		const existing = this.pending.get(key);
		if (existing) return existing;
		const request = this.fetch(url, kind, contentType).then((result) => {
			if (this.pending.get(key) === request) {
				this.responseURLs.set(key, result.url);
				if (result.custom) this.customResponses.add(key);
			}
			return result.blob;
		});
		this.pending.set(key, request);
		request.catch(() => {
			if (this.pending.get(key) === request) this.pending.delete(key);
		});
		return request;
	}
	async fetch(url, kind, contentType) {
		var _a;
		const { signal } = this.context;
		if (signal.aborted) throw signal.reason;
		const request = Object.freeze({
			url,
			kind,
			contentType
		});
		const resolvers = [(_a = this.options.resources) === null || _a === void 0 ? void 0 : _a.resolve, ...(this.options.plugins || []).map((plugin) => plugin.resolveResource)];
		for (let i = 0; i < resolvers.length; i += 1) {
			const resolve = resolvers[i];
			if (!resolve) continue;
			try {
				const result = await resolveWithAbort(resolve, request, this.context);
				if (signal.aborted) throw signal.reason;
				if (result === void 0) continue;
				if (result == null || typeof result.arrayBuffer !== "function") throw new TypeError("Resource resolvers must return a Blob or undefined");
				return {
					blob: result,
					url,
					custom: true
				};
			} catch (cause) {
				if (signal.aborted) throw signal.reason;
				const error = new ResourceResolverError(cause);
				try {
					this.reportFailure(url, kind, error, "reject");
				} catch (_b) {}
				throw error;
			}
		}
		const requestURL = new URL(url, readDOMProperty(document, "baseURI"));
		requestURL.hash = "";
		const originalURL = requestURL.href;
		const originalNonce = requestURL.searchParams.getAll("_htmlToImage");
		let nonce;
		if (this.options.cacheBust) {
			nonce = String(Date.now());
			requestURL.searchParams.set("_htmlToImage", nonce);
		}
		let response;
		try {
			response = await fetch(requestURL.href, Object.assign(Object.assign({}, this.options.fetchRequestInit), { signal }));
		} catch (error) {
			if (signal.aborted) throw signal.reason;
			throw new ResourceFetchError(errorMessage(error));
		}
		if (!response.ok) throw new ResourceFetchError(`Resource request failed (${response.status}): ${url}`, response.status || void 0);
		const finalURL = new URL(response.url || requestURL.href);
		if (nonce && finalURL.searchParams.get("_htmlToImage") === nonce) {
			finalURL.searchParams.delete("_htmlToImage");
			originalNonce.forEach((value) => finalURL.searchParams.append("_htmlToImage", value));
		}
		let blob = await response.blob();
		if (kind === "stylesheet") {
			const type = firstMediaType(response.headers.get("Content-Type") || "");
			if (/;\s*charset\s*=/i.test(type) && type !== blob.type) blob = blob.slice(0, blob.size, type);
		}
		return {
			blob,
			url: response.url === requestURL.href ? originalURL : finalURL.href,
			custom: false
		};
	}
	clear() {
		this.pending.clear();
		this.responseURLs.clear();
		this.customResponses.clear();
	}
};
// node_modules/html-to-image/es/task.js
var tasks = /* @__PURE__ */ new WeakMap();
function getTask(options) {
	return tasks.get(options);
}
function copyOptions(defaults, overrides = {}) {
	const options = Object.assign(Object.assign({}, defaults), overrides);
	options.style = Object.assign(Object.assign({}, defaults.style), overrides.style);
	options.resources = Object.assign(Object.assign({}, defaults.resources), overrides.resources);
	options.plugins = [...defaults.plugins || [], ...overrides.plugins || []].map((plugin) => Object.freeze(Object.assign({}, plugin)));
	options.exclude = options.exclude ? [...options.exclude] : void 0;
	options.includeStyleProperties = options.includeStyleProperties ? [...options.includeStyleProperties] : void 0;
	if (options.fetchRequestInit) options.fetchRequestInit = Object.assign(Object.assign({}, options.fetchRequestInit), { headers: new Headers(options.fetchRequestInit.headers) });
	return options;
}
var CaptureTask = class {
	getSVGTransform() {
		if (!this.cssAnimations.eligible) {
			this.cssAnimations.clear();
			return;
		}
		return this.transformSVG.bind(this);
	}
	transformSVG(svg) {
		return this.cssAnimations.transform(svg, () => this.check());
	}
	recordFractionalFixed(plan) {
		if (!(plan === null || plan === void 0 ? void 0 : plan.size)) return;
		plan.forEach((value, element) => this.fractionalFixed.set(element, value));
	}
	addClonedStyle(rule, owner, insetScrollbarShadow = false) {
		this.clonedStyles.push({
			rule,
			owner,
			insetScrollbarShadow
		});
	}
	getClonedStyles(root) {
		const styles = this.clonedStyles.filter(({ owner }) => !owner || readDOMMethod(root, "matches")(owner) || readDOMMethod(root, "querySelector")(owner));
		return {
			text: styles.map(({ rule }) => rule).join("\n"),
			insetScrollbarShadow: styles.some((style) => style.insetScrollbarShadow)
		};
	}
	excludeSource(node) {
		this.excludedSources.add(node);
	}
	isExcludedSource(node) {
		let current = node;
		while (current) {
			if (this.excludedSources.has(current)) return true;
			current = readDOMProperty(current, "parentNode") || readDOMProperty(current, "host") || null;
		}
		return false;
	}
	registerClone(copy, source) {
		this.cloneSources.set(copy, source);
		this.clonedSources.add(source);
	}
	getCloneSource(copy) {
		return this.cloneSources.get(copy);
	}
	hasClonedSource(source) {
		return this.clonedSources.has(source);
	}
	clearCloneSources() {
		this.cloneSources = /* @__PURE__ */ new WeakMap();
		this.clonedSources = /* @__PURE__ */ new WeakSet();
		this.excludedSources = /* @__PURE__ */ new WeakSet();
	}
	clearSnapshotResources() {
		this.cssAnimations.clear();
		this.fractionalFixed.clear();
		this.svgShapeGrid = void 0;
		this.svgShapePaint = false;
		this.clonedStyles = [];
		this.resources.clear();
	}
	constructor(options) {
		var _a, _b;
		this.options = options;
		this.cssAnimations = new CSSAnimationSnapshots();
		this.svgShapePaint = false;
		this.fractionalFixed = /* @__PURE__ */ new Map();
		this.controller = new AbortController();
		this.diagnostics = [];
		this.cloneSources = /* @__PURE__ */ new WeakMap();
		this.clonedSources = /* @__PURE__ */ new WeakSet();
		this.clonedStyles = [];
		this.excludedSources = /* @__PURE__ */ new WeakSet();
		this.inheritedStyles = /* @__PURE__ */ new WeakMap();
		this.cleanups = [];
		this.disposed = false;
		const names = /* @__PURE__ */ new Set();
		(_a = options.plugins) === null || _a === void 0 || _a.forEach(({ name }) => {
			if (!name || names.has(name)) throw new Error(`Capture plugin names must be unique: "${name}"`);
			names.add(name);
		});
		if (options.timeout != null && (!Number.isFinite(options.timeout) || options.timeout < 0)) throw new Error("Capture timeout must be a finite, non-negative number");
		if (options.cloneTimeSliceMs != null && (!Number.isFinite(options.cloneTimeSliceMs) || options.cloneTimeSliceMs < 0)) throw new Error("cloneTimeSliceMs must be a finite, non-negative number");
		if (options.stabilizationAttempts != null && (!Number.isInteger(options.stabilizationAttempts) || options.stabilizationAttempts < 1 || options.stabilizationAttempts > 10)) throw new Error("stabilizationAttempts must be an integer from 1 to 10");
		this.context = Object.freeze({ signal: this.controller.signal });
		this.resources = new ResourceLoader(options, this.context, (diagnostic) => this.warn(diagnostic));
		[options.signal, (_b = options.fetchRequestInit) === null || _b === void 0 ? void 0 : _b.signal].forEach((signal) => {
			if (!signal) return;
			const abort = () => this.controller.abort(signal.reason);
			if (signal.aborted) abort();
			else {
				signal.addEventListener("abort", abort, { once: true });
				this.cleanups.push(() => signal.removeEventListener("abort", abort));
			}
		});
		tasks.set(options, this);
	}
	warn(diagnostic) {
		var _a, _b;
		this.diagnostics.push(diagnostic);
		(_b = (_a = this.options).onEvent) === null || _b === void 0 || _b.call(_a, Object.freeze({
			type: "warning",
			diagnostic
		}));
	}
	check() {
		if (this.disposed) throw new Error("Capture has been disposed");
		if (this.controller.signal.aborted) throw this.controller.signal.reason;
	}
	getInheritedStyleValue(node, name) {
		let cached = this.inheritedStyles.get(node);
		if (!cached) {
			cached = {
				style: readDOMMethod(readDOMProperty(readDOMProperty(node, "ownerDocument"), "defaultView") || window, "getComputedStyle")(node),
				values: /* @__PURE__ */ new Map()
			};
			this.inheritedStyles.set(node, cached);
		}
		if (!cached.values.has(name)) cached.values.set(name, readDOMMethod(cached.style, "getPropertyValue")(name));
		return cached.values.get(name);
	}
	clearInheritedStyles() {
		this.inheritedStyles = /* @__PURE__ */ new WeakMap();
	}
	maybeYieldClone() {
		var _a;
		const slice = (_a = this.options.cloneTimeSliceMs) !== null && _a !== void 0 ? _a : 16;
		if (slice === 0) return void 0;
		const now = performance.now();
		if (this.cloneSliceStartedAt == null) {
			this.cloneSliceStartedAt = now;
			return;
		}
		if (now - this.cloneSliceStartedAt < slice) return void 0;
		return new Promise((resolve) => {
			const channel = new MessageChannel();
			channel.port1.onmessage = () => {
				channel.port1.close();
				channel.port2.close();
				resolve();
			};
			channel.port2.postMessage(void 0);
		}).then(() => {
			this.check();
			this.cloneSliceStartedAt = performance.now();
		});
	}
	stage(stage) {
		var _a, _b;
		this.check();
		(_b = (_a = this.options).onEvent) === null || _b === void 0 || _b.call(_a, Object.freeze({
			type: "stage",
			stage
		}));
		this.check();
	}
	output(output) {
		var _a, _b;
		this.check();
		(_b = (_a = this.options).onEvent) === null || _b === void 0 || _b.call(_a, Object.freeze({
			type: "output",
			output: Object.freeze(output)
		}));
		this.check();
	}
	async run(operation) {
		this.check();
		const { signal } = this.controller;
		return new Promise((resolve, reject) => {
			var _a;
			let timer;
			const clean = () => {
				if (timer != null) clearTimeout(timer);
				signal.removeEventListener("abort", abort);
			};
			const abort = () => {
				clean();
				reject(signal.aborted ? signal.reason : new DOMException("Capture aborted", "AbortError"));
			};
			signal.addEventListener("abort", abort, { once: true });
			const timeout = (_a = this.options.timeout) !== null && _a !== void 0 ? _a : 3e4;
			if (timeout > 0) timer = setTimeout(() => {
				this.controller.abort(new DOMException("Capture timed out", "TimeoutError"));
			}, timeout);
			Promise.resolve().then(() => {
				this.check();
				return operation();
			}).then((value) => {
				clean();
				if (signal.aborted) abort();
				else resolve(value);
			}, (error) => {
				clean();
				reject(error);
			});
		});
	}
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.clearSnapshotResources();
		this.controller.abort(new DOMException("Capture disposed", "AbortError"));
		this.cleanups.forEach((cleanup) => cleanup());
		this.cleanups = [];
		this.clearInheritedStyles();
		this.clearCloneSources();
	}
};
// node_modules/html-to-image/es/util.js
function resolveUrl(url, baseUrl) {
	try {
		return new URL(url, baseUrl || readDOMProperty(document, "baseURI")).href;
	} catch (_a) {
		return url;
	}
}
var uuid = (() => {
	let counter = 0;
	const random = () => `0000${(Math.random() * 36 ** 4 << 0).toString(36)}`.slice(-4);
	return () => {
		counter += 1;
		return `u${random()}${counter}`;
	};
})();
function toArray(arrayLike) {
	return copyDOMCollection(arrayLike);
}
function getStyleProperties(style, selected) {
	return selected != null ? selected : toArray(style || readDOMMethod(window, "getComputedStyle")(readDOMProperty(document, "documentElement")));
}
function getNodeDimension(node, style, dimension, measureGutter, measureVideoBox) {
	const value = readDOMMethod(style, "getPropertyValue");
	const width = dimension === "width";
	const edge = (name) => parseFloat(value(name) || "0");
	const start = edge(width ? "border-left-width" : "border-top-width");
	const end = edge(width ? "border-right-width" : "border-bottom-width");
	if (measureVideoBox) {
		const length = value(dimension);
		if (length.endsWith("px")) {
			const size = parseFloat(length);
			const box = value("box-sizing") === "border-box" ? size : size + edge(width ? "padding-left" : "padding-top") + edge(width ? "padding-right" : "padding-bottom") + start + end;
			if (Number.isFinite(box)) return box;
		}
	}
	const client = readDOMProperty(node, width ? "clientWidth" : "clientHeight");
	const clientBox = client + start + end;
	if (!measureGutter) return clientBox;
	const overflow = value(width ? "overflow-y" : "overflow-x");
	if (overflow !== "auto" && overflow !== "scroll" && !(overflow === "hidden" && value("scrollbar-gutter").includes("stable"))) return clientBox;
	const offset = readDOMProperty(node, width ? "offsetWidth" : "offsetHeight");
	return offset - client > Math.ceil(start + end) ? offset : clientBox;
}
function getImageSize(targetNode, options = {}) {
	const { width, height } = options;
	if (width != null && height != null) return {
		width,
		height,
		legacyVideoViewport: void 0
	};
	const owner = readDOMProperty(targetNode, "ownerDocument");
	const style = readDOMMethod(readDOMProperty(owner, "defaultView") || window, "getComputedStyle")(targetNode);
	const html = readDOMProperty(targetNode, "namespaceURI") === "http://www.w3.org/1999/xhtml";
	const measureVideoBox = html && readDOMProperty(targetNode, "localName") === "video" && readDOMProperty(readDOMMethod(targetNode, "getClientRects")(), "length") > 0;
	const measureGutter = html && targetNode !== readDOMProperty(owner, "documentElement") && targetNode !== readDOMProperty(owner, "body") && readDOMMethod(style, "getPropertyValue")("display") !== "inline";
	const measure = (axis, precise = measureVideoBox) => getNodeDimension(targetNode, style, axis, measureGutter, precise);
	const size = {
		width: width !== null && width !== void 0 ? width : measure("width"),
		height: height !== null && height !== void 0 ? height : measure("height")
	};
	const legacyVideoViewport = measureVideoBox && width == null && height == null && options.canvasWidth == null && options.canvasHeight == null && !(Number.isInteger(size.width) && Number.isInteger(size.height)) ? {
		width: measure("width", false),
		height: measure("height", false)
	} : void 0;
	return Object.assign(Object.assign({}, size), { legacyVideoViewport });
}
function getPixelRatio() {
	let ratio;
	let FINAL_PROCESS;
	try {
		FINAL_PROCESS = process;
	} catch (e) {}
	const val = FINAL_PROCESS && FINAL_PROCESS.env ? FINAL_PROCESS.env.devicePixelRatio : null;
	if (val) {
		ratio = parseInt(val, 10);
		if (Number.isNaN(ratio)) ratio = 1;
	}
	return ratio || readDOMProperty(window, "devicePixelRatio") || 1;
}
var canvasDimensionLimit = 16384;
function exceedsCanvasDimensions(width, height) {
	return width > canvasDimensionLimit || height > canvasDimensionLimit;
}
function scaleShortCanvasAxis(size, longSide) {
	return size === 0 ? 0 : Math.max(1, size * (canvasDimensionLimit / longSide));
}
function checkCanvasDimensions(canvas) {
	const width = readDOMProperty(canvas, "width");
	const height = readDOMProperty(canvas, "height");
	if (width > canvasDimensionLimit && width > height) {
		writeDOMProperty(canvas, "height", scaleShortCanvasAxis(height, width));
		writeDOMProperty(canvas, "width", canvasDimensionLimit);
	} else if (height > canvasDimensionLimit) {
		writeDOMProperty(canvas, "width", scaleShortCanvasAxis(width, height));
		writeDOMProperty(canvas, "height", canvasDimensionLimit);
	}
}
function canvasToBlob$1(canvas, options = {}) {
	if (readDOMProperty(canvas, "toBlob")) return new Promise((resolve) => {
		var _a;
		readDOMMethod(canvas, "toBlob")(resolve, options.type ? options.type : "image/png", (_a = options.quality) !== null && _a !== void 0 ? _a : 1);
	});
	return new Promise((resolve) => {
		var _a;
		const binaryString = readDOMMethod(window, "atob")(readDOMMethod(canvas, "toDataURL")(options.type ? options.type : void 0, (_a = options.quality) !== null && _a !== void 0 ? _a : void 0).split(",")[1]);
		const len = binaryString.length;
		const binaryArray = new Uint8Array(len);
		for (let i = 0; i < len; i += 1) binaryArray[i] = binaryString.charCodeAt(i);
		resolve(new Blob([binaryArray], { type: options.type ? options.type : "image/png" }));
	});
}
function createImage(url, options, image) {
	return new Promise((resolve, reject) => {
		var _a, _b;
		const img = image || new Image();
		const signal = ((_a = getTask(options)) === null || _a === void 0 ? void 0 : _a.context.signal) || options.signal;
		let timer;
		const clean = () => {
			if (timer != null) clearTimeout(timer);
			writeDOMProperty(img, "onload", null);
			writeDOMProperty(img, "onerror", null);
			signal === null || signal === void 0 || signal.removeEventListener("abort", abort);
		};
		const fail = (error) => {
			clean();
			writeDOMProperty(img, "src", "");
			reject(error);
		};
		const abort = () => fail((signal === null || signal === void 0 ? void 0 : signal.aborted) ? signal.reason : new DOMException("Image load aborted", "AbortError"));
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) {
			abort();
			return;
		}
		signal === null || signal === void 0 || signal.addEventListener("abort", abort, { once: true });
		const timeout = (_b = options.timeout) !== null && _b !== void 0 ? _b : 3e4;
		if (timeout > 0) timer = setTimeout(() => fail(new DOMException("Image load timed out", "TimeoutError")), timeout);
		writeDOMProperty(img, "onload", () => {
			Promise.resolve().then(() => typeof readDOMProperty(img, "decode") === "function" ? readDOMMethod(img, "decode")() : void 0).catch(() => {
				if (!readDOMProperty(img, "naturalWidth")) throw new Error("Image could not be decoded");
			}).then(() => {
				clean();
				resolve(img);
			}, fail);
		});
		writeDOMProperty(img, "onerror", () => fail(/* @__PURE__ */ new Error("Image could not be loaded")));
		writeDOMProperty(img, "crossOrigin", "anonymous");
		writeDOMProperty(img, "decoding", "sync");
		writeDOMProperty(img, "src", url);
	});
}
async function svgToDataURL(svg, transform) {
	return Promise.resolve().then(() => new XMLSerializer().serializeToString((transform === null || transform === void 0 ? void 0 : transform(svg)) || svg)).then((xml) => xml.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")).then(encodeURIComponent).then((html) => `data:image/svg+xml;charset=utf-8,${html}`);
}
function preserveInlineInsetOrder(svg) {
	const inset = /^(?:top|right|bottom|left|inset(?:-(?:block|inline)(?:-(?:start|end))?)?)$/;
	const probe = readDOMMethod(readDOMProperty(svg, "ownerDocument"), "createElementNS")("http://www.w3.org/1999/xhtml", "div").style;
	copyDOMCollection(readDOMMethod(svg, "querySelectorAll")("[style*=\"inset-\" i]")).forEach((node) => {
		const element = node;
		const style = readDOMProperty(element, "style");
		if (!style) return;
		const getValue = readDOMMethod(style, "getPropertyValue");
		if (getValue("inset") === "auto" && getValue("inset-block") === "auto" && getValue("inset-inline") === "auto") return;
		const properties = copyDOMCollection(style);
		const insets = properties.filter((name) => inset.test(name));
		if (!insets.some((name) => name.startsWith("inset-")) || !insets.some((name) => !name.startsWith("inset-"))) return;
		const text = readDOMMethod(element, "getAttribute")("style") || "";
		probe.cssText = text;
		const replay = copyDOMCollection(probe).filter((name) => inset.test(name));
		if (insets.join() === replay.join()) return;
		const reset = properties.includes("all");
		const declarations = (reset ? properties : insets).map((name) => {
			const priority = readDOMMethod(style, "getPropertyPriority")(name);
			return `${CSS.escape(name)}:${getValue(name)}${priority ? " !important" : ""};`;
		}).join("");
		readDOMMethod(element, "setAttribute")("style", reset ? declarations : `${serializeStyle(style, text)};${declarations}`);
	});
}
async function nodeToDataURL(node, width, height, ownerDocument = readDOMProperty(node, "ownerDocument"), clonedStyles = "", transform, preserveInsetOrder = false) {
	const xmlns = "http://www.w3.org/2000/svg";
	const svg = readDOMMethod(ownerDocument, "createElementNS")(xmlns, "svg");
	const foreignObject = readDOMMethod(ownerDocument, "createElementNS")(xmlns, "foreignObject");
	readDOMMethod(svg, "setAttribute")("width", `${width}`);
	readDOMMethod(svg, "setAttribute")("height", `${height}`);
	readDOMMethod(svg, "setAttribute")("viewBox", `0 0 ${width} ${height}`);
	readDOMMethod(foreignObject, "setAttribute")("width", "100%");
	readDOMMethod(foreignObject, "setAttribute")("height", "100%");
	readDOMMethod(foreignObject, "setAttribute")("x", "0");
	readDOMMethod(foreignObject, "setAttribute")("y", "0");
	readDOMMethod(foreignObject, "setAttribute")("externalResourcesRequired", "true");
	if (clonedStyles) {
		const style = readDOMMethod(ownerDocument, "createElementNS")(xmlns, "style");
		writeDOMProperty(style, "textContent", `@layer ${uuid()} { ${clonedStyles} }`);
		readDOMMethod(svg, "append")(style);
	}
	readDOMMethod(svg, "appendChild")(foreignObject);
	readDOMMethod(foreignObject, "appendChild")(node);
	return svgToDataURL(svg, (input) => {
		const snapshot = (transform === null || transform === void 0 ? void 0 : transform(input)) || input;
		if (preserveInsetOrder) preserveInlineInsetOrder(snapshot);
		preserveStyleAttributes(snapshot);
		return snapshot;
	});
}
var isInstanceOfElement = (node, instance) => {
	if (node instanceof instance) return true;
	const nodePrototype = Object.getPrototypeOf(node);
	if (nodePrototype === null) return false;
	return readDOMProperty(readDOMProperty(nodePrototype, "constructor"), "name") === instance.name || isInstanceOfElement(nodePrototype, instance);
};
// node_modules/html-to-image/es/clone-pseudos.js
var generatedPseudoStyles = /* @__PURE__ */ new WeakMap();
function isUnchangedPseudoStyle(element) {
	return generatedPseudoStyles.get(element) === readDOMProperty(element, "textContent");
}
function formatCSSText(style) {
	const content = readDOMMethod(style, "getPropertyValue")("content");
	return `${readDOMProperty(style, "cssText")} content: '${content.replace(/'|"/g, "")}';`;
}
function formatCSSProperties(style, selected) {
	return getStyleProperties(style, selected).map((name) => {
		return `${name}: ${readDOMMethod(style, "getPropertyValue")(name)}${readDOMMethod(style, "getPropertyPriority")(name) ? " !important" : ""};`;
	}).join(" ");
}
function getPseudoElementStyle(className, pseudo, style, selected) {
	const selector = `.${className}:${pseudo}`;
	const cssText = readDOMProperty(style, "cssText") && selected == null ? formatCSSText(style) : formatCSSProperties(style, selected);
	return readDOMMethod(document, "createTextNode")(`${selector}{${cssText}}`);
}
function clonePseudoElement(nativeNode, clonedNode, pseudo, selected, options) {
	var _a;
	const style = readDOMMethod(readDOMProperty(readDOMProperty(nativeNode, "ownerDocument"), "defaultView") || window, "getComputedStyle")(nativeNode, pseudo);
	const animationState = options && ((_a = getTask(options)) === null || _a === void 0 ? void 0 : _a.cssAnimations);
	const animationPseudo = pseudo === ":before" ? "::before" : "::after";
	animationState === null || animationState === void 0 || animationState.observe(nativeNode, clonedNode, style, selected, animationPseudo);
	const content = readDOMMethod(style, "getPropertyValue")("content");
	if (content === "" || content === "none") return;
	const className = uuid();
	try {
		writeDOMProperty(clonedNode, "className", `${readDOMProperty(clonedNode, "className")} ${className}`);
	} catch (err) {
		return;
	}
	const styleElement = readDOMMethod(document, "createElement")("style");
	readDOMMethod(styleElement, "appendChild")(getPseudoElementStyle(className, pseudo, style, selected));
	generatedPseudoStyles.set(styleElement, readDOMProperty(styleElement, "textContent"));
	readDOMMethod(clonedNode, "appendChild")(styleElement);
	animationState === null || animationState === void 0 || animationState.rememberPseudo(clonedNode, animationPseudo, styleElement, `.${className}:${pseudo}`);
}
function clonePseudoElements(nativeNode, clonedNode, selected, options) {
	clonePseudoElement(nativeNode, clonedNode, ":before", selected, options);
	clonePseudoElement(nativeNode, clonedNode, ":after", selected, options);
}
// node_modules/html-to-image/es/mimes.js
var WOFF = "application/font-woff";
var JPEG = "image/jpeg";
var mimes = {
	woff: WOFF,
	woff2: WOFF,
	ttf: "application/font-truetype",
	eot: "application/vnd.ms-fontobject",
	png: "image/png",
	jpg: JPEG,
	jpeg: JPEG,
	gif: "image/gif",
	tiff: "image/tiff",
	svg: "image/svg+xml",
	webp: "image/webp"
};
function getExtension(url) {
	const match = /\.([^./]*?)$/g.exec(url);
	return match ? match[1] : "";
}
function getMimeType(url) {
	return mimes[getExtension(url).toLowerCase()] || "";
}
// node_modules/html-to-image/es/dataurl.js
function isDataUrl(url) {
	return /^data:/i.test(url);
}
function makeDataUrl(content, mimeType) {
	return `data:${mimeType};base64,${content}`;
}
function getResourceLoader(options) {
	var _a;
	return ((_a = getTask(options)) === null || _a === void 0 ? void 0 : _a.resources) || new ResourceLoader(options, { signal: options.signal || new AbortController().signal });
}
async function resourceToDataURL(resourceUrl, contentType, options, kind = "image", missing = "omit") {
	var _a;
	const loader = getResourceLoader(options);
	try {
		const blob = await loader.load(resourceUrl, kind, contentType);
		return await blobToDataURL(blob.type || !contentType ? blob : blob.slice(0, blob.size, contentType));
	} catch (error) {
		const signal = ((_a = getTask(options)) === null || _a === void 0 ? void 0 : _a.context.signal) || options.signal;
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
		if (error instanceof ResourceResolverError) throw error;
		const placeholder = options.imagePlaceholder || "";
		loader.reportFailure(resourceUrl, kind, error, placeholder ? "placeholder" : missing);
		return placeholder;
	}
}
// node_modules/html-to-image/es/embed-resources.js
var URL_REGEX = /url\((['"]?)([^'"]+?)\1\)/g;
var URL_WITH_FORMAT_REGEX = /url\([^)]+\)\s*format\((["']?)([^"']+)\1\)/g;
var FONT_SRC_REGEX = /src:\s*(?:url\([^)]+\)\s*format\([^)]+\)[,;]\s*)+/g;
function toRegex(url) {
	const escaped = url.replace(/([.*+?^${}()|\[\]\/\\])/g, "\\$1");
	return new RegExp(`(url\\(['"]?)(${escaped})(['"]?\\))`, "g");
}
function parseURLs(cssText) {
	const urls = [];
	cssText.replace(URL_REGEX, (raw, quotation, url) => {
		urls.push(url);
		return raw;
	});
	return urls.filter((url) => !isDataUrl(url) && !url.trim().startsWith("#"));
}
async function embed(cssText, resourceURL, baseURL, options, getContentFromUrl, kind = "image") {
	const resolvedURL = baseURL ? resolveUrl(resourceURL, baseURL) : resourceURL;
	const contentType = getMimeType(resourceURL);
	let dataURL;
	if (getContentFromUrl) dataURL = makeDataUrl(await getContentFromUrl(resolvedURL), contentType);
	else dataURL = await resourceToDataURL(resolvedURL, contentType, options, kind);
	return cssText.replace(toRegex(resourceURL), `$1${dataURL}$3`);
}
function filterPreferredFontFormat(str, { preferredFontFormat }) {
	return !preferredFontFormat ? str : str.replace(FONT_SRC_REGEX, (match) => {
		while (true) {
			const [src, , format] = URL_WITH_FORMAT_REGEX.exec(match) || [];
			if (!format) return "";
			if (format === preferredFontFormat) return `src: ${src};`;
		}
	});
}
function shouldEmbed(url) {
	return url.search(URL_REGEX) !== -1;
}
async function embedResources(cssText, baseUrl, options, kind = "image") {
	if (!shouldEmbed(cssText)) return cssText;
	const filteredCSSText = filterPreferredFontFormat(cssText, options);
	return parseURLs(filteredCSSText).reduce((deferred, url) => deferred.then((css) => embed(css, url, baseUrl, options, void 0, kind)), Promise.resolve(filteredCSSText));
}
// node_modules/html-to-image/es/svg-style-imports.js
function rewriteSVGStyleURLs(text, resolve) {
	text = text.split("\0").join("�");
	let result = "";
	let start = 0;
	const quotedEnd = (index) => {
		const quote = text[index++];
		let closed = false;
		while (index < text.length) if (text[index] === "\\") index += text[index + 1] === "\r" && text[index + 2] === "\n" ? 3 : 2;
		else if (/[\r\n\f]/.test(text[index])) break;
		else if (text[index++] === quote) {
			closed = true;
			break;
		}
		return {
			end: Math.min(index, text.length),
			closed
		};
	};
	for (let index = 0; index < text.length;) if (text.slice(index, index + 2) === "/*") {
		const end = text.indexOf("*/", index + 2);
		index = end < 0 ? text.length : end + 2;
	} else if (text[index] === "\"" || text[index] === "'") index = quotedEnd(index).end;
	else if (text.slice(index, index + 4).toLowerCase() === "url(" && (index === 0 || !/[\w\\\u0080-\uffff-]/.test(text[index - 1]))) {
		let cursor = index + 4;
		while (/[ \t\r\n\f]/.test(text[cursor] || "") && cursor < text.length) cursor++;
		const quoted = text[cursor] === "\"" || text[cursor] === "'";
		const valueStart = cursor + (quoted ? 1 : 0);
		let valueEnd;
		let valid = true;
		if (quoted) {
			const end = quotedEnd(cursor);
			cursor = end.end;
			valid = end.closed;
			valueEnd = cursor - 1;
			while (/[ \t\r\n\f]/.test(text[cursor] || "") && cursor < text.length) cursor++;
		} else {
			while (cursor < text.length && text[cursor] !== ")") {
				const char = text[cursor];
				if (char === "\\") {
					const escape = /^\\(?:[0-9a-f]{1,6}(?:\r\n|[ \t\r\n\f])?|[^\r\n\f])/i.exec(text.slice(cursor));
					if (!escape) valid = false;
					cursor += (escape === null || escape === void 0 ? void 0 : escape[0].length) || 1;
				} else if (/[ \t\r\n\f]/.test(char)) {
					while (/[ \t\r\n\f]/.test(text[cursor] || "") && cursor < text.length) cursor++;
					if (text[cursor] !== ")") valid = false;
				} else {
					if (/["'(]/.test(char) || char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) valid = false;
					cursor++;
				}
			}
			valueEnd = cursor;
		}
		if (!valid && text[cursor] === ")") {
			index = cursor + 1;
			continue;
		}
		if (text[cursor] === ")" && valid) {
			const replacement = resolve((quoted ? text.slice(valueStart, valueEnd) : text.slice(valueStart, valueEnd).replace(/^[ \t\r\n\f]+|[ \t\r\n\f]+$/g, "")).replace(/\\(?:([0-9a-f]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|[\r\n\f])|([\s\S]))/gi, (match, hex, newline, char) => {
				if (hex) {
					const point = parseInt(hex, 16);
					return String.fromCodePoint(!point || point > 1114111 || point >= 55296 && point <= 57343 ? 65533 : point);
				}
				return newline ? "" : char;
			}));
			if (replacement !== void 0) {
				result += text.slice(start, index) + `url(${JSON.stringify(replacement)})`;
				start = cursor + 1;
			}
			index = cursor + 1;
		} else index++;
	} else index++;
	return result + text.slice(start);
}
async function rewriteSVGStyleURLsAsync(text, resolve) {
	const values = [];
	rewriteSVGStyleURLs(text, (value) => {
		values.push(value);
	});
	const replacements = [];
	for (let index = 0; index < values.length; index += 1) replacements.push(await resolve(values[index]));
	let index = 0;
	return rewriteSVGStyleURLs(text, () => replacements[index++]);
}
function ruleHead(text) {
	let quote = "";
	let parentheses = 0;
	let brackets = 0;
	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		if (char === "\\") index++;
		else if (quote) {
			if (char === quote) quote = "";
		} else if (char === "\"" || char === "'") quote = char;
		else if (char === "(") parentheses++;
		else if (char === ")") parentheses--;
		else if (char === "[") brackets++;
		else if (char === "]") brackets--;
		else if (char === "{" && !parentheses && !brackets) return text.slice(0, index);
	}
	return text;
}
async function decodeCSS(blob, metadata, environment) {
	const bytes = new Uint8Array(await blob.arrayBuffer());
	const decoder = (label) => {
		if (!label) return void 0;
		try {
			return new TextDecoder(label);
		} catch (_a) {
			return;
		}
	};
	let encoding;
	if (bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191) encoding = new TextDecoder("utf-8");
	else if (bytes[0] === 255 && bytes[1] === 254) encoding = new TextDecoder("utf-16le");
	else if (bytes[0] === 254 && bytes[1] === 255) encoding = new TextDecoder("utf-16be");
	const charset = /;\s*charset\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;\s]*))/i.exec(metadata);
	encoding || (encoding = decoder(charset && (charset[1] || charset[2] || charset[3]) || void 0));
	if (!encoding) {
		const prefix = Array.from(bytes.slice(0, 1024), (byte) => String.fromCharCode(byte)).join("");
		const declared = /^@charset "([^"]*)";/.exec(prefix);
		encoding = decoder(declared === null || declared === void 0 ? void 0 : declared[1]);
		if ((encoding === null || encoding === void 0 ? void 0 : encoding.encoding) === "utf-16be" || (encoding === null || encoding === void 0 ? void 0 : encoding.encoding) === "utf-16le") encoding = new TextDecoder("utf-8");
	}
	encoding || (encoding = decoder(environment) || new TextDecoder("utf-8"));
	return {
		text: encoding.decode(bytes),
		encoding: encoding.encoding
	};
}
function createInertStyleParser(document) {
	const parserDocument = readDOMMethod(readDOMProperty(document, "implementation"), "createHTMLDocument")();
	return (css) => {
		const style = readDOMMethod(parserDocument, "createElement")("style");
		writeDOMProperty(style, "textContent", css);
		readDOMMethod(readDOMProperty(parserDocument, "head"), "append")(style);
		return style;
	};
}
async function prepareSVGFileStyle(text, document, policy, load, check, report) {
	const parse = createInertStyleParser(document);
	const view = readDOMProperty(document, "defaultView") || window;
	const active = /* @__PURE__ */ new Set();
	const resolveURLs = (css, base) => rewriteSVGStyleURLs(css, (value) => {
		if (value.startsWith("#")) return void 0;
		try {
			return new URL(value, base).href;
		} catch (_a) {
			return "about:invalid";
		}
	});
	const visit = async (rules, layers, base, encoding = readDOMProperty(document, "characterSet")) => {
		const result = [];
		for (let index = 0; index < readDOMProperty(rules, "length"); index++) {
			await check();
			const rule = readDOMProperty(rules, index);
			if (readDOMProperty(rule, "type") === CSSRule.IMPORT_RULE) {
				const imported = rule;
				if (!policy.dataImports || !/^data:/i.test(readDOMProperty(imported, "href"))) continue;
				const media = readDOMProperty(readDOMProperty(imported, "media"), "mediaText");
				if (media && !readDOMProperty(readDOMMethod(view, "matchMedia")(media), "matches")) continue;
				const supports = readDOMProperty(imported, "supportsText");
				if (supports && !readDOMProperty(view, "CSS").supports(`(${supports})`)) continue;
				const layer = readDOMProperty(imported, "layerName");
				if (layer != null && policy.importLayers === "none") continue;
				const url = new URL(readDOMProperty(imported, "href"));
				url.hash = "";
				if (active.has(url.href)) continue;
				active.add(url.href);
				try {
					const blob = await load(url.href);
					const metadata = blob.type || url.href.slice(5).split(",")[0];
					if (metadata.split(";")[0].trim().toLowerCase() !== "text/css") continue;
					const decoded = await decodeCSS(blob, metadata, encoding);
					const parser = parse(decoded.text);
					try {
						let css = await visit(readDOMProperty(readDOMProperty(parser, "sheet"), "cssRules"), policy.fileLayers, url.href, decoded.encoding);
						if (layer != null && policy.importLayers === "ordered") css = `@layer ${layer}{${css}}`;
						if (supports) css = `@supports (${supports}){${css}}`;
						if (media && media !== "all") css = `@media ${media}{${css}}`;
						result.push(css);
					} finally {
						readDOMMethod(parser, "remove")();
					}
				} catch (error) {
					report(url.href, error);
				} finally {
					active.delete(url.href);
				}
			} else if (readDOMProperty(rule, "type") === CSSRule.STYLE_RULE) result.push(base ? resolveURLs(readDOMProperty(rule, "cssText"), base) : readDOMProperty(rule, "cssText"));
			else if (/^@layer\b/i.test(readDOMProperty(rule, "cssText"))) {
				if (layers === "none") continue;
				if (hasDOMProperty("cssRules", rule)) {
					const css = await visit(readDOMProperty(rule, "cssRules"), layers, base, encoding);
					result.push(layers === "flat" ? css : `${ruleHead(readDOMProperty(rule, "cssText"))}{${css}}`);
				} else if (layers === "ordered") result.push(readDOMProperty(rule, "cssText"));
			} else if (hasDOMProperty("cssRules", rule)) {
				const css = await visit(readDOMProperty(rule, "cssRules"), layers, base, encoding);
				result.push(`${ruleHead(readDOMProperty(rule, "cssText"))}{${css}}`);
			} else result.push(base ? resolveURLs(readDOMProperty(rule, "cssText"), base) : readDOMProperty(rule, "cssText"));
		}
		return result.join("\n");
	};
	const parser = parse(text);
	try {
		return await visit(readDOMProperty(readDOMProperty(parser, "sheet"), "cssRules"), policy.fileLayers);
	} finally {
		readDOMMethod(parser, "remove")();
	}
}
// node_modules/html-to-image/es/embed-webfonts.js
var documentFontNames = /* @__PURE__ */ new WeakMap();
function fontFamilies(value) {
	const result = [];
	let quote = "";
	let start = 0;
	for (let i = 0; i < value.length; i += 1) {
		const char = value[i];
		if (char === "\\") i += 1;
		else if (quote) {
			if (char === quote) quote = "";
		} else if (char === "\"" || char === "'") quote = char;
		else if (char === ",") {
			result.push(value.slice(start, i).trim());
			start = i + 1;
		}
	}
	result.push(value.slice(start).trim());
	return result.filter(Boolean);
}
function normalizeFontFamily(font) {
	const raw = font.trim();
	return (/^(["']).*\1$/.test(raw) ? raw.slice(1, -1) : raw.replace(/\s+/g, " ")).replace(/\\([0-9a-f]{1,6}\s?|[\s\S])/gi, (_, escaped) => {
		const code = /^[0-9a-f]/i.test(escaped) ? parseInt(escaped, 16) : void 0;
		if (code === void 0) return escaped;
		return String.fromCodePoint(code > 0 && code <= 1114111 ? code : 65533);
	}).toLowerCase();
}
function scopedFontName(document, family) {
	let id = documentFontNames.get(document);
	if (!id) {
		id = uuid();
		documentFontNames.set(document, id);
	}
	const encoded = Array.from(family, (char) => char.codePointAt(0).toString(16)).join("-");
	return `hti-font-${id}-${encoded}`;
}
function collectFontScopes(node, source, options) {
	const scopes = /* @__PURE__ */ new Map();
	const task = getTask(options);
	const addUsed = (scope, value) => {
		fontFamilies(value).forEach((family) => scope.used.add(normalizeFontFamily(family)));
	};
	const visitStyleRules = (scope, rules) => {
		copyDOMCollection(rules).forEach((rule) => {
			if (readDOMProperty(rule, "type") === CSSRule.STYLE_RULE) addUsed(scope, readDOMMethod(readDOMProperty(rule, "style"), "getPropertyValue")("font-family"));
			else if (hasDOMProperty("cssRules", rule)) visitStyleRules(scope, readDOMProperty(rule, "cssRules"));
		});
	};
	const visit = (element, inherited) => {
		var _a;
		const original = (task === null || task === void 0 ? void 0 : task.getCloneSource(element)) || (readDOMProperty(readDOMProperty(element, "ownerDocument"), "defaultView") ? element : inherited);
		const document = readDOMProperty(original, "ownerDocument");
		let scope = scopes.get(document);
		if (!scope) {
			scope = {
				source: original,
				nodes: [],
				styles: [],
				used: /* @__PURE__ */ new Set(),
				names: /* @__PURE__ */ new Map()
			};
			scopes.set(document, scope);
		}
		scope.nodes.push(element);
		const family = ((_a = readOptionalDOMMethod(readDOMProperty(element, "style"), "getPropertyValue")) === null || _a === void 0 ? void 0 : _a("font-family")) || readDOMMethod(readDOMMethod(readDOMProperty(readDOMProperty(element, "ownerDocument"), "defaultView") || window, "getComputedStyle")(element), "getPropertyValue")("font-family");
		addUsed(scope, family);
		if (readDOMProperty(element, "tagName").toLowerCase() === "style") {
			const sheet = new CSSStyleSheet();
			readDOMMethod(sheet, "replaceSync")(readDOMProperty(element, "textContent") || "");
			scope.styles.push({
				node: element,
				sheet,
				baseURL: readDOMProperty(original, "baseURI")
			});
			visitStyleRules(scope, readDOMProperty(sheet, "cssRules"));
		}
		copyDOMCollection(readDOMProperty(element, "children")).forEach((child) => visit(child, original));
		if (readDOMProperty(element, "shadowRoot")) copyDOMCollection(readDOMProperty(readDOMProperty(element, "shadowRoot"), "children")).forEach((child) => visit(child, original));
		if (isInstanceOfElement(element, HTMLIFrameElement)) {
			let body = null;
			try {
				body = readOptionalDOMProperty(readDOMProperty(element, "contentDocument"), "body") || null;
			} catch (_b) {}
			if (body) visit(body, body);
		}
	};
	visit(node, source);
	return Array.from(scopes.values());
}
async function collectFontRules(node, options, extra) {
	const ownerDocument = readDOMProperty(node, "ownerDocument");
	const view = readDOMProperty(ownerDocument, "defaultView");
	const loader = getResourceLoader(options);
	const rules = [];
	const visited = /* @__PURE__ */ new Set();
	const fetched = /* @__PURE__ */ new Set();
	let parseStyle;
	const matchesMedia = (media) => {
		if (!view || !media) return true;
		try {
			const query = typeof media === "string" ? media : readDOMProperty(media, "mediaText");
			return !query || readDOMProperty(readDOMMethod(view, "matchMedia")(query), "matches");
		} catch (_a) {
			return true;
		}
	};
	const supportsCondition = (condition) => {
		if (!view || !condition) return true;
		try {
			return readDOMMethod(readDOMProperty(view, "CSS"), "supports")(condition);
		} catch (_a) {
			return true;
		}
	};
	const report = (url, error) => {
		var _a;
		(_a = getTask(options)) === null || _a === void 0 || _a.check();
		if (error instanceof Error && error.name === "ResourceResolverError") throw error;
		loader.reportFailure(url, "stylesheet", error, "omit");
	};
	const visitRules = async (items, baseURL, inert = false) => {
		var _a;
		for (let i = 0; i < readDOMProperty(items, "length"); i += 1) {
			(_a = getTask(options)) === null || _a === void 0 || _a.check();
			const rule = readDOMProperty(items, i);
			const type = readDOMProperty(rule, "type");
			if (type === CSSRule.FONT_FACE_RULE) {
				const style = readDOMProperty(rule, "style");
				if (readDOMMethod(style, "getPropertyValue")("src")) rules.push({
					cssText: readDOMProperty(rule, "cssText"),
					family: normalizeFontFamily(readDOMMethod(style, "getPropertyValue")("font-family")),
					baseURL
				});
			} else if (type === CSSRule.IMPORT_RULE) {
				const imported = rule;
				if (!matchesMedia(readDOMProperty(imported, "media")) || !supportsCondition(readDOMProperty(imported, "supportsText"))) continue;
				const sheet = !inert && readDOMProperty(imported, "styleSheet");
				if (sheet) await visitSheet(sheet, baseURL);
				else await visitRemote(new URL(readDOMProperty(imported, "href"), baseURL).href);
			} else if (hasDOMProperty("cssRules", rule)) {
				if (type === CSSRule.MEDIA_RULE && !matchesMedia(readDOMProperty(rule, "media")) || type === CSSRule.SUPPORTS_RULE && !supportsCondition(readDOMProperty(rule, "conditionText"))) continue;
				await visitRules(readDOMProperty(rule, "cssRules"), baseURL, inert);
			}
		}
	};
	const visitRemote = async (url) => {
		var _a;
		if (fetched.has(url)) return;
		fetched.add(url);
		try {
			const css = await (await loader.load(url, "stylesheet")).text();
			(_a = getTask(options)) === null || _a === void 0 || _a.check();
			const responseURL = loader.responseURL(url, "stylesheet");
			parseStyle || (parseStyle = createInertStyleParser(ownerDocument));
			const style = parseStyle(css);
			try {
				const sheet = readDOMProperty(style, "sheet");
				if (!sheet) throw new Error("Stylesheet parser did not create a CSS sheet");
				await visitRules(readDOMProperty(sheet, "cssRules"), responseURL, true);
			} finally {
				readDOMMethod(style, "remove")();
			}
		} catch (error) {
			report(url, error);
		}
	};
	const visitSheet = async (sheet, baseURL) => {
		if (visited.has(sheet) || !matchesMedia(readDOMProperty(sheet, "media"))) return;
		visited.add(sheet);
		const base = readDOMProperty(sheet, "href") || baseURL;
		let items;
		try {
			items = readDOMProperty(sheet, "cssRules");
		} catch (error) {
			if (readDOMProperty(sheet, "href")) await visitRemote(readDOMProperty(sheet, "href"));
			else report(base, error);
			return;
		}
		await visitRules(items, base);
	};
	const sheets = /* @__PURE__ */ new Map();
	const addSheet = (sheet) => sheets.set(sheet, readDOMProperty(ownerDocument, "baseURI"));
	copyDOMCollection(readDOMProperty(ownerDocument, "styleSheets")).forEach(addSheet);
	copyDOMCollection(readDOMProperty(ownerDocument, "adoptedStyleSheets") || []).forEach(addSheet);
	const collectShadowSheets = (element) => {
		const shadow = readDOMProperty(element, "shadowRoot");
		if (shadow) {
			copyDOMCollection(readDOMProperty(shadow, "adoptedStyleSheets") || []).forEach(addSheet);
			readDOMMethod(readDOMMethod(shadow, "querySelectorAll")("style,link"), "forEach")((element) => {
				const sheet = readDOMProperty(element, "sheet");
				if (sheet) addSheet(sheet);
			});
			copyDOMCollection(readDOMProperty(shadow, "children")).forEach(collectShadowSheets);
		}
		copyDOMCollection(readDOMProperty(element, "children")).forEach(collectShadowSheets);
	};
	collectShadowSheets(node);
	extra.forEach(({ node, sheet, baseURL }) => {
		if (matchesMedia(readDOMMethod(node, "getAttribute")("media"))) sheets.set(sheet, baseURL);
	});
	const collected = Array.from(sheets);
	for (let i = 0; i < collected.length; i += 1) {
		const [sheet, baseURL] = collected[i];
		await visitSheet(sheet, baseURL);
	}
	return rules;
}
async function prepareFontCSS(node, options, source) {
	const scopes = collectFontScopes(node, source, options);
	return {
		cssText: (await Promise.all(scopes.map(async (scope) => {
			const rules = await collectFontRules(scope.source, options, scope.styles);
			const unique = /* @__PURE__ */ new Set();
			const used = rules.filter((rule) => {
				const identity = JSON.stringify([rule.cssText, rule.baseURL]);
				if (!scope.used.has(rule.family) || unique.has(identity)) return false;
				unique.add(identity);
				return true;
			});
			return Promise.all(used.map((rule) => {
				let { cssText } = rule;
				if (readDOMProperty(scope.source, "ownerDocument") !== readDOMProperty(source, "ownerDocument")) {
					const name = scopedFontName(readDOMProperty(scope.source, "ownerDocument"), rule.family);
					scope.names.set(rule.family, name);
					const copy = new CSSStyleSheet();
					readDOMMethod(copy, "replaceSync")(cssText);
					const descriptors = readDOMProperty(readDOMProperty(readDOMProperty(copy, "cssRules"), 0), "style");
					cssText = `@font-face { font-family: ${name}; ${copyDOMCollection(descriptors).filter((property) => property !== "font-family").map((property) => `${property}: ${readDOMMethod(descriptors, "getPropertyValue")(property)};`).join(" ")} }`;
				}
				return embedResources(cssText, rule.baseURL, options, "font");
			}));
		}))).map((rules) => rules.join("\n")).join("\n"),
		scopes
	};
}
function applyFontScopes(scopes) {
	scopes.forEach((scope) => {
		const rename = (style) => {
			const value = readDOMMethod(style, "getPropertyValue")("font-family");
			if (!value) return false;
			let changed = false;
			const names = fontFamilies(value).map((family) => {
				const name = scope.names.get(normalizeFontFamily(family));
				if (!name) return family;
				changed = true;
				return name;
			});
			if (changed) readDOMMethod(style, "setProperty")("font-family", names.join(", "), readDOMMethod(style, "getPropertyPriority")("font-family"));
			return changed;
		};
		scope.nodes.forEach((node) => {
			const style = readDOMProperty(node, "style");
			if (style) rename(style);
		});
		scope.styles.forEach(({ node, sheet }) => {
			const visit = (parent) => {
				let changed = false;
				for (let i = readDOMProperty(readDOMProperty(parent, "cssRules"), "length") - 1; i >= 0; i -= 1) {
					const rule = readDOMProperty(readDOMProperty(parent, "cssRules"), i);
					if (readDOMProperty(rule, "type") === CSSRule.FONT_FACE_RULE) {
						readDOMMethod(parent, "deleteRule")(i);
						changed = true;
					} else if (readDOMProperty(rule, "type") === CSSRule.STYLE_RULE) changed = rename(readDOMProperty(rule, "style")) || changed;
					else if (hasDOMProperty("cssRules", rule)) changed = visit(rule) || changed;
				}
				return changed;
			};
			if (visit(sheet)) writeDOMProperty(node, "textContent", copyDOMCollection(readDOMProperty(sheet, "cssRules")).map((rule) => readDOMProperty(rule, "cssText")).join("\n"));
		});
	});
}
function declaredFontFamilies(cssText) {
	const sheet = new CSSStyleSheet();
	readDOMMethod(sheet, "replaceSync")(cssText);
	const names = /* @__PURE__ */ new Set();
	const visit = (rules) => {
		copyDOMCollection(rules).forEach((rule) => {
			if (readDOMProperty(rule, "type") === CSSRule.FONT_FACE_RULE) names.add(normalizeFontFamily(readDOMMethod(readDOMProperty(rule, "style"), "getPropertyValue")("font-family")));
			else if (hasDOMProperty("cssRules", rule)) visit(readDOMProperty(rule, "cssRules"));
		});
	};
	visit(readDOMProperty(sheet, "cssRules"));
	return names;
}
async function getWebFontCSS(node, options, styleSource = node) {
	if (!readDOMProperty(node, "ownerDocument")) throw new Error("Provided element is not within a Document");
	return (await prepareFontCSS(node, options, styleSource)).cssText;
}
function getSVGStyleFontCSS(families, loadedFamilies, source, options) {
	const loaded = new Set(loadedFamilies.map(normalizeFontFamily));
	const document = readDOMMethod(readDOMProperty(readDOMProperty(source, "ownerDocument"), "implementation"), "createHTMLDocument")();
	const node = Reflect.apply(readDOMProperty(document, "createElement"), document, ["div"]);
	families.forEach((value) => {
		const used = fontFamilies(value).filter((name) => loaded.has(normalizeFontFamily(name)));
		if (used.length) {
			const span = Reflect.apply(readDOMProperty(document, "createElement"), document, ["span"]);
			writeDOMProperty(readDOMProperty(span, "style"), "fontFamily", used.join(", "));
			readDOMMethod(node, "append")(span);
		}
	});
	return readDOMProperty(node, "childElementCount") ? getWebFontCSS(node, options, source) : Promise.resolve("");
}
async function embedWebFonts(clonedNode, options, styleSource = clonedNode) {
	var _a;
	if (options.skipFonts && options.fontEmbedCSS == null) return;
	let cssText;
	let scopes;
	if (options.fontEmbedCSS != null) {
		cssText = options.fontEmbedCSS;
		const declared = declaredFontFamilies(cssText);
		scopes = collectFontScopes(clonedNode, styleSource, options);
		scopes.forEach((scope) => {
			if (readDOMProperty(scope.source, "ownerDocument") === readDOMProperty(styleSource, "ownerDocument")) return;
			scope.used.forEach((family) => {
				const name = scopedFontName(readDOMProperty(scope.source, "ownerDocument"), family);
				if (declared.has(normalizeFontFamily(name))) scope.names.set(family, name);
			});
		});
	} else ({cssText, scopes} = await prepareFontCSS(clonedNode, options, styleSource));
	(_a = getTask(options)) === null || _a === void 0 || _a.check();
	applyFontScopes(scopes);
	if (cssText) {
		const style = readDOMMethod(readDOMProperty(clonedNode, "ownerDocument"), "createElement")("style");
		writeDOMProperty(style, "textContent", cssText);
		readDOMMethod(clonedNode, "insertBefore")(style, readDOMProperty(clonedNode, "firstChild"));
	}
}
// node_modules/html-to-image/es/svg-relative-paint.js
var ns$1 = "http://www.w3.org/2000/svg";
async function detectSVGRelativePaintBase(document, check) {
	const view = readDOMProperty(document, "defaultView");
	if (!view || readDOMProperty(view, "innerWidth") < 20 || readDOMProperty(view, "innerHeight") < 20) return void 0;
	const hostId = uuid(), localId = uuid(), missingId = uuid();
	const svg = readDOMMethod(document, "createElementNS")(ns$1, "svg");
	readDOMMethod(svg, "setAttribute")("width", "20");
	readDOMMethod(svg, "setAttribute")("height", "20");
	writeDOMProperty(readDOMProperty(svg, "style"), "cssText", "position:absolute!important;left:0!important;top:0!important;width:20px!important;height:20px!important");
	const defs = readDOMMethod(document, "createElementNS")(ns$1, "defs");
	const clip = (id) => {
		const node = readDOMMethod(document, "createElementNS")(ns$1, "clipPath");
		readDOMMethod(node, "setAttribute")("id", id);
		const rect = readDOMMethod(document, "createElementNS")(ns$1, "rect");
		readDOMMethod(rect, "setAttribute")("width", "10");
		readDOMMethod(rect, "setAttribute")("height", "20");
		readDOMMethod(node, "append")(rect);
		return node;
	};
	readDOMMethod(defs, "append")(clip(hostId), clip(localId));
	readDOMMethod(svg, "append")(defs);
	const xmlDocument = readDOMMethod(readDOMProperty(document, "implementation"), "createDocument")(ns$1, "svg");
	const xmlRoot = readDOMProperty(xmlDocument, "documentElement");
	const localDefs = readDOMMethod(xmlDocument, "createElementNS")(ns$1, "defs");
	readDOMMethod(localDefs, "append")(readDOMMethod(xmlDocument, "importNode")(clip(localId), true));
	readDOMMethod(xmlRoot, "append")(localDefs);
	const targets = [
		readDOMProperty(document, "URL").split("#")[0] + "#" + hostId,
		"#" + localId,
		"#" + missingId,
		""
	];
	targets.forEach((target, index) => {
		const group = readDOMMethod(xmlDocument, "createElementNS")(ns$1, "g");
		readDOMMethod(group, "setAttribute")("id", `probe-${index}`);
		const rect = readDOMMethod(xmlDocument, "createElementNS")(ns$1, "rect");
		readDOMMethod(rect, "setAttribute")("width", "20");
		readDOMMethod(rect, "setAttribute")("height", "20");
		readDOMMethod(rect, "setAttribute")("fill", "green");
		if (target) readDOMMethod(rect, "setAttribute")("clip-path", `url(${JSON.stringify(target)})`);
		readDOMMethod(group, "append")(rect);
		readDOMMethod(xmlRoot, "append")(group);
	});
	const text = new XMLSerializer().serializeToString(xmlDocument);
	const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
	const uses = targets.map((_, index) => {
		const use = readDOMMethod(document, "createElementNS")(ns$1, "use");
		readDOMMethod(use, "setAttribute")("href", url + `#probe-${index}`);
		readDOMMethod(svg, "append")(use);
		return use;
	});
	try {
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(svg);
		const deadline = Date.now() + 5e3;
		while (Date.now() < deadline) {
			check();
			uses.forEach((use) => writeDOMProperty(readDOMProperty(use, "style"), "display", "inline"));
			const widths = uses.map((use) => readDOMProperty(readDOMMethod(use, "getBBox")(), "width"));
			const hits = uses.map((use) => {
				uses.forEach((other) => {
					writeDOMProperty(readDOMProperty(other, "style"), "display", other === use ? "inline" : "none");
				});
				return [5, 15].map((x) => readDOMMethod(document, "elementFromPoint")(x, 10) === use);
			});
			if (widths.every((width) => width === 20) && hits[1][0] && !hits[1][1] && hits[2].every(Boolean) && hits[3].every(Boolean)) {
				if (hits[0][0]) return hits[0][1] ? "page" : "file";
				return;
			}
			await new Promise((resolve) => setTimeout(resolve, 0));
		}
		check();
		return;
	} finally {
		uses.forEach((use) => readDOMMethod(use, "removeAttribute")("href"));
		readDOMMethod(svg, "remove")();
		URL.revokeObjectURL(url);
	}
}
function relativePaintRules(sheet) {
	const result = {
		normal: [],
		important: [],
		animated: [],
		unknown: false,
		transitions: false
	};
	if (!sheet) return result;
	try {
		const pending = copyDOMCollection(readDOMProperty(sheet, "cssRules")).map((rule) => ({
			rule,
			animated: false
		}));
		const seen = /* @__PURE__ */ new WeakSet();
		while (pending.length) {
			const { rule, animated } = pending.pop();
			if (seen.has(rule)) continue;
			seen.add(rule);
			if (hasDOMProperty("style", rule)) {
				const style = readDOMProperty(rule, "style");
				copyDOMCollection(style).forEach((name) => {
					if (/^(?:-webkit-)?transition(?:-|$)/.test(name)) result.transitions = true;
					(name === "all" ? ["fill", "stroke"] : ["fill", "stroke"].includes(name) ? [name] : []).forEach((property) => {
						if (!result.normal.includes(property)) result.normal.push(property);
						if (readDOMMethod(style, "getPropertyPriority")(name) === "important" && !result.important.includes(property)) result.important.push(property);
						if (animated && !result.animated.includes(property)) result.animated.push(property);
					});
				});
			}
			if (hasDOMProperty("cssRules", rule)) {
				const nextAnimated = animated || readDOMProperty(rule, "type") === CSSRule.KEYFRAMES_RULE;
				copyDOMCollection(readDOMProperty(rule, "cssRules")).forEach((child) => pending.push({
					rule: child,
					animated: nextAnimated
				}));
			}
			if (hasDOMProperty("styleSheet", rule)) result.unknown = true;
		}
	} catch (_a) {
		result.unknown = true;
	}
	return result;
}
function rebaseSVGRelativePaint(computed, measured, original, property, fileBase, rules, inherited) {
	if (property !== "fill" && property !== "stroke" || rules.unknown || rules.transitions || readDOMProperty(original, "namespaceURI") !== ns$1) return computed;
	const style = readDOMProperty(original, "style");
	if (readDOMMethod(style, "getPropertyValue")("all") || copyDOMCollection(style).some((name) => /^(?:-webkit-)?transition(?:-|$)/.test(name))) return computed;
	const inline = readDOMMethod(style, "getPropertyValue")(property);
	const important = readDOMMethod(style, "getPropertyPriority")(property) === "important";
	if (inline ? !important && (rules.important.includes(property) || rules.animated.includes(property)) : rules.normal.includes(property)) return computed;
	const raw = inline || readDOMMethod(original, "getAttribute")(property) || "";
	if (inherited && computed === inherited.computed && /^(?:inherit|unset)?$/i.test(raw.trim())) return inherited.rebased;
	const values = [], marker = "__capture_paint_url__";
	const marked = rewriteSVGStyleURLs(raw, (value) => {
		values.push(value);
		return marker;
	}).trim();
	const prefix = `url(${JSON.stringify(marker)})`;
	if (values.length !== 1 || !marked.startsWith(prefix) || values[0].startsWith("#")) return computed;
	const fallback = marked.slice(prefix.length).trim();
	if (/\\|\b(?:var|attr|env)\s*\(/i.test(fallback) || fallback.includes("--") || fallback && fallback.toLowerCase() !== "none" && !readDOMMethod(CSS, "supports")("color", fallback) || !readDOMMethod(CSS, "supports")(property, raw)) return computed;
	try {
		const expected = new URL(values[0], readDOMProperty(measured, "baseURI")).href;
		const desired = new URL(values[0], fileBase()).href;
		if (expected === desired) return computed;
		return rewriteSVGStyleURLs(computed, (value) => value === expected ? desired : void 0);
	} catch (_a) {
		return computed;
	}
}
// node_modules/html-to-image/es/svg-stylesheet-paint.js
var ns = "http://www.w3.org/2000/svg";
var indirect = /\b(?:var|attr|env)\s*\(|\b(?:inherit|initial|unset|revert(?:-layer)?)\b/i;
var motion = /^(?:-webkit-)?(?:animation|transition)(?:-|$)/;
var selector = /^(?:[a-z][\w-]*|\*)?(?:[.#][A-Za-z_][\w-]*|\[[A-Za-z_][\w-]*(?:[~|^$*]?=(?:"[^"\\]*"|'[^'\\]*'|[-\w]+))?(?:\s+[is])?\])*$/;
function singleURL(value) {
	const urls = [], marker = "__hti_stylesheet_paint__";
	const text = rewriteSVGStyleURLs(value, (url) => {
		urls.push(url);
		return marker;
	}).trim();
	return urls.length === 1 && text === `url(${JSON.stringify(marker)})` ? urls[0] : void 0;
}
function stylesheetPaintRules(sheet) {
	const result = {
		unknown: false,
		rules: []
	};
	try {
		const rules = readDOMProperty(sheet, "cssRules");
		for (let i = 0; i < readDOMProperty(rules, "length"); i += 1) {
			const rule = readDOMProperty(rules, i);
			const name = readDOMProperty(rule, "selectorText");
			if (readDOMProperty(rule, "type") !== CSSRule.STYLE_RULE || !name || !selector.test(name) || name.includes("\\") || hasDOMProperty("cssRules", rule) && readDOMProperty(readDOMProperty(rule, "cssRules"), "length")) return {
				unknown: true,
				rules: []
			};
			const style = readDOMProperty(rule, "style");
			const item = { selector: name };
			if (copyDOMCollection(style).some((property) => property === "all" || motion.test(property)) || indirect.test(readDOMProperty(style, "cssText"))) return {
				unknown: true,
				rules: []
			};
			for (let p = 0; p < 2; p += 1) {
				const property = p ? "stroke" : "fill";
				const value = readDOMMethod(style, "getPropertyValue")(property);
				if (!value) continue;
				const uri = singleURL(value);
				if (!uri && value !== "none" && !readDOMMethod(CSS, "supports")("color", value)) return {
					unknown: true,
					rules: []
				};
				if (readDOMMethod(style, "getPropertyPriority")(property) === "important") item[property] = uri || value;
			}
			result.rules.push(item);
		}
	} catch (_a) {
		return {
			unknown: true,
			rules: []
		};
	}
	return result;
}
/** Freeze a proven important fill winner; stroke has no measured capability. */
function freezeStylesheetPaint(computed, measured, original, property, fileURL, rules) {
	if (property !== "fill" || rules.unknown || readDOMProperty(original, "namespaceURI") !== ns) return computed;
	const style = readDOMProperty(original, "style");
	if (readDOMMethod(style, "getPropertyPriority")(property) === "important" || readDOMMethod(style, "getPropertyValue")("all") || copyDOMCollection(style).some((name) => motion.test(name)) || indirect.test(readDOMProperty(style, "cssText"))) return computed;
	const value = singleURL(computed);
	if (!value) return computed;
	try {
		const target = new URL(value);
		if (!target.hash) return computed;
		const paintURL = target.href;
		const documentURL = new URL(fileURL);
		target.hash = "";
		documentURL.hash = "";
		if (target.href === documentURL.href) return computed;
		let matching = false;
		for (let i = 0; i < rules.rules.length; i += 1) {
			const rule = rules.rules[i];
			const candidate = rule[property];
			if (candidate && readDOMMethod(measured, "matches")(rule.selector)) {
				if (new URL(candidate).href !== paintURL) return computed;
				matching = true;
			}
		}
		return matching ? "none" : computed;
	} catch (_a) {
		return computed;
	}
}
/** Native file-CSS cross-document fill capability; no HTTP or source nodes. */
async function detectStylesheetPaint(document, check, signal) {
	const tile = 6;
	const columns = 3;
	const width = 18;
	const height = 12;
	const view = readDOMProperty(document, "defaultView");
	if (!view || readDOMProperty(view, "innerWidth") < width || readDOMProperty(view, "innerHeight") < height) return void 0;
	const root = readDOMMethod(document, "createElementNS")(ns, "svg");
	const uses = [];
	let sourceURL, targetURL;
	const release = () => {
		uses.splice(0).forEach(({ use }) => readDOMMethod(use, "removeAttribute")("href"));
		readDOMMethod(root, "remove")();
		const urls = [sourceURL, targetURL];
		sourceURL = targetURL = void 0;
		urls.forEach((url) => {
			if (url) URL.revokeObjectURL(url);
		});
	};
	try {
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
		signal === null || signal === void 0 || signal.addEventListener("abort", release, { once: true });
		const local = uuid(), target = uuid(), missing = uuid();
		const names = Array.from({ length: 6 }, () => uuid());
		const pattern = (id) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${tile}" height="${tile}"><rect width="${tile}" height="${tile}" fill="green"/></pattern>`;
		targetURL = URL.createObjectURL(new Blob([`<svg xmlns="${ns}"><defs>${pattern(target)}</defs><g id="${names[5]}"><rect width="${tile}" height="${tile}" fill="green"/></g></svg>`], { type: "image/svg+xml" }));
		const css = [
			`url("${targetURL}#${target}")`,
			`url(#${local})`,
			"green",
			"none",
			`url("${targetURL}#${missing}") none`
		].map((value, i) => `#${names[i]} rect{fill:${value}!important}`).join("");
		sourceURL = URL.createObjectURL(new Blob([`<svg xmlns="${ns}"><defs>${pattern(local)}</defs><style>${css}</style>${names.slice(0, 5).map((name, i) => `<g id="${name}"><rect width="${tile}" height="${tile}" fill="${i === 1 || i === 2 ? "none" : "green"}"/></g>`).join("")}</svg>`], { type: "image/svg+xml" }));
		readDOMMethod(root, "setAttribute")("width", String(width));
		readDOMMethod(root, "setAttribute")("height", String(height));
		readDOMMethod(root, "setAttribute")("style", "position:absolute!important;left:0!important;top:0!important");
		const defs = readDOMMethod(document, "createElementNS")(ns, "defs");
		readDOMMethod(defs, "insertAdjacentHTML")("afterbegin", pattern(local));
		readDOMMethod(root, "append")(defs);
		names.forEach((name, i) => {
			const use = readDOMMethod(document, "createElementNS")(ns, "use");
			const x = i % columns * tile;
			const y = Math.floor(i / columns) * tile;
			readDOMMethod(use, "setAttribute")("x", String(x));
			readDOMMethod(use, "setAttribute")("y", String(y));
			readDOMMethod(use, "setAttribute")("href", (i === 5 ? targetURL : sourceURL) + "#" + name);
			readDOMMethod(use, "setAttribute")("pointer-events", "visiblePainted");
			readDOMMethod(root, "append")(use);
			uses.push({
				use,
				x,
				y
			});
		});
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(root);
		const deadline = Date.now() + 5e3;
		let previous;
		while (Date.now() < deadline) {
			check();
			if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
			const widths = uses.map(({ use }) => readDOMProperty(readDOMMethod(use, "getBBox")(), "width"));
			const hits = uses.map(({ use, x, y }) => [
				1,
				3,
				5
			].map((offset) => readDOMMethod(document, "elementFromPoint")(x + offset, y + 3) === use));
			const known = widths.every((width) => width === tile) && [
				1,
				2,
				5
			].every((i) => hits[i].every(Boolean)) && [3, 4].every((i) => hits[i].every((hit) => !hit));
			const state = JSON.stringify(hits);
			if (known && state === previous) {
				if (hits[0].every(Boolean)) return true;
				if (hits[0].every((hit) => !hit)) return false;
				return;
			}
			previous = known ? state : void 0;
			await new Promise((resolve) => setTimeout(resolve, 0));
		}
		check();
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
		return;
	} finally {
		signal === null || signal === void 0 || signal.removeEventListener("abort", release);
		release();
	}
}
// node_modules/html-to-image/es/svg-style-scope.js
var installedFontCSS = /* @__PURE__ */ new WeakMap();
async function detectSVGFragmentPolicy(document, check) {
	const view = readDOMProperty(document, "defaultView");
	if (!view || readDOMProperty(view, "innerWidth") < 16 || readDOMProperty(view, "innerHeight") < 11) throw new Error("SVG fragment scope probe needs a larger active viewport");
	const ns = "http://www.w3.org/2000/svg";
	const id = uuid();
	const svg = readDOMMethod(document, "createElementNS")(ns, "svg");
	readDOMMethod(svg, "setAttribute")("width", "20");
	readDOMMethod(svg, "setAttribute")("height", "20");
	writeDOMProperty(readDOMProperty(svg, "style"), "cssText", "position:absolute!important;left:0!important;top:0!important;width:20px!important;height:20px!important");
	writeDOMProperty(svg, "innerHTML", `<defs><clipPath id="${id}"><rect width="12" height="20"/></clipPath></defs>`);
	const xml = `<svg xmlns="${ns}"><defs><clipPath id="${id}"><rect width="6" height="20"/></clipPath></defs><g id="probe"><rect width="20" height="20" fill="green" clip-path="url(#${id})"/></g><g id="flat"><rect width="20" height="20" fill="green"/></g></svg>`;
	const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
	const use = readDOMMethod(document, "createElementNS")(ns, "use");
	readDOMMethod(use, "setAttribute")("href", url + "#probe");
	const control = readDOMMethod(document, "createElementNS")(ns, "use");
	readDOMMethod(control, "setAttribute")("href", url + "#flat");
	readDOMMethod(svg, "append")(use, control);
	try {
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(svg);
		const deadline = Date.now() + 5e3;
		while (Date.now() < deadline) {
			check();
			readDOMMethod(readDOMProperty(use, "style"), "removeProperty")("display");
			writeDOMProperty(readDOMProperty(control, "style"), "display", "none");
			const ready = readDOMProperty(readDOMMethod(use, "getBBox")(), "width") === 20;
			const inside = readDOMMethod(document, "elementFromPoint")(2, 10) === use;
			const outside = readDOMMethod(document, "elementFromPoint")(15, 10) !== use;
			const page = readDOMMethod(document, "elementFromPoint")(8, 10) === use;
			writeDOMProperty(readDOMProperty(use, "style"), "display", "none");
			readDOMMethod(readDOMProperty(control, "style"), "removeProperty")("display");
			const flat = readDOMProperty(readDOMMethod(control, "getBBox")(), "width") === 20 && readDOMMethod(document, "elementFromPoint")(15, 10) === control;
			if (ready && inside && outside && flat) return page ? "page" : "file";
			await new Promise((resolve) => setTimeout(resolve, 0));
		}
		check();
		throw new Error("SVG fragment scope clipping controls did not become ready");
	} finally {
		readDOMMethod(use, "removeAttribute")("href");
		readDOMMethod(control, "removeAttribute")("href");
		readDOMMethod(svg, "remove")();
		URL.revokeObjectURL(url);
	}
}
function pageStyleText(document, unavailable) {
	const resolve = (text, base) => rewriteSVGStyleURLs(text, (value) => {
		try {
			return new URL(value, base).href;
		} catch (_a) {
			return;
		}
	});
	const active = /* @__PURE__ */ new Set();
	const read = (sheet) => {
		if (readDOMProperty(sheet, "disabled")) return "";
		if (active.has(sheet)) return "";
		const base = readDOMProperty(sheet, "href") || readDOMProperty(document, "baseURI");
		let rules;
		try {
			rules = readDOMProperty(sheet, "cssRules");
		} catch (error) {
			unavailable(base, error);
			return "";
		}
		active.add(sheet);
		let text;
		try {
			text = copyDOMCollection(rules).map((rule) => {
				if (readDOMProperty(rule, "type") === CSSRule.IMPORT_RULE) {
					const imported = rule;
					if (!readDOMProperty(imported, "styleSheet")) {
						unavailable(readDOMProperty(imported, "href"), /* @__PURE__ */ new Error("Native page stylesheet import is not readable"));
						return "";
					}
					let value = read(readDOMProperty(imported, "styleSheet"));
					if (readDOMProperty(imported, "layerName") != null) value = `@layer ${readDOMProperty(imported, "layerName")}{${value}}`;
					if (readDOMProperty(imported, "supportsText")) value = `@supports (${readDOMProperty(imported, "supportsText")}){${value}}`;
					const media = readDOMProperty(readDOMProperty(imported, "media"), "mediaText");
					return media && media !== "all" ? `@media ${media}{${value}}` : value;
				}
				return resolve(readDOMProperty(rule, "cssText"), base);
			}).join("\n");
		} finally {
			active.delete(sheet);
		}
		const media = readDOMProperty(readDOMProperty(sheet, "media"), "mediaText");
		return media && media !== "all" ? `@media ${media}{${text}}` : text;
	};
	return [...copyDOMCollection(readDOMProperty(document, "styleSheets")), ...copyDOMCollection(readDOMProperty(document, "adoptedStyleSheets") || [])].map(read).join("\n");
}
function snapshotSVGPageStyles(document, report) {
	const warnings = [];
	let reported = false;
	try {
		const text = pageStyleText(document, (url, error) => warnings.push({
			url,
			error
		}));
		return Object.assign(() => {
			if (!reported) {
				reported = true;
				warnings.forEach(({ url, error }) => report(url, error));
			}
			return text;
		}, { complete: warnings.length === 0 });
	} catch (error) {
		return Object.assign(() => {
			throw error;
		}, { complete: false });
	}
}
function svgStyleContextKey(host) {
	const properties = /* @__PURE__ */ new Map();
	for (let parent = host; parent; parent = readDOMProperty(parent, "parentElement")) {
		const style = readDOMProperty(parent, "style");
		if (!style) continue;
		copyDOMCollection(style).forEach((name) => {
			if (name.startsWith("--") && !properties.has(name)) properties.set(name, readDOMMethod(style, "getPropertyValue")(name));
		});
	}
	return JSON.stringify([
		readDOMProperty(readDOMProperty(host, "style"), "cssText"),
		copyDOMCollection(readDOMProperty(host, "attributes")).filter((attribute) => ![
			"id",
			"class",
			"href",
			"style"
		].includes(readDOMProperty(attribute, "localName"))).map((attribute) => [
			readDOMProperty(attribute, "namespaceURI"),
			readDOMProperty(attribute, "name"),
			readDOMProperty(attribute, "value")
		]),
		Array.from(properties).sort(([a], [b]) => a.localeCompare(b))
	]);
}
async function detectSVGStylePolicy(document, check, reportImportError, reportFragmentError, reportRelativePaintError, measureRelativePaint = false) {
	const widths = [];
	const deadline = performance.now() + 5e3;
	for (let index = 0; index < 4; index++) {
		check();
		const name = uuid();
		const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="21" height="10" viewBox="0 0 21 10"><style>.${name}{display:${index === 0 ? "none" : "block"}}</style><g id="probe"><rect class="${name}" width="10" height="10"/><rect x="20" width="1" height="1"/></g></svg>`;
		const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
		const style = readDOMMethod(document, "createElement")("style");
		if (index === 1) writeDOMProperty(style, "textContent", `.${name}{display:none!important}`);
		const svg = readDOMMethod(document, "createElementNS")("http://www.w3.org/2000/svg", "svg");
		writeDOMProperty(readDOMProperty(svg, "style"), "cssText", "position:absolute!important;left:-9999px!important;visibility:hidden!important;display:block!important");
		const use = readDOMMethod(document, "createElementNS")("http://www.w3.org/2000/svg", "use");
		readDOMMethod(use, "setAttribute")("href", index === 3 ? url : url + "#probe");
		readDOMMethod(svg, "append")(use);
		const control = readDOMMethod(use, "cloneNode")(false);
		readDOMMethod(control, "setAttribute")("href", url + "#probe");
		if (index === 3) readDOMMethod(svg, "append")(control);
		try {
			readDOMMethod(readDOMProperty(document, "documentElement"), "append")(style, svg);
			let width = 0;
			let ready = false;
			while (performance.now() < deadline) {
				check();
				width = readDOMProperty(readDOMMethod(use, "getBBox")(), "width");
				ready = index === 3 ? readDOMProperty(readDOMMethod(control, "getBBox")(), "width") === 21 : width > 0;
				if (ready) break;
				await new Promise((resolve) => setTimeout(resolve, 0));
			}
			check();
			if (!ready || width !== 1 && width !== 21 && !(index === 3 && width === 0)) throw new Error("External SVG style probe did not become ready");
			widths.push(width);
		} finally {
			readDOMMethod(style, "remove")();
			readDOMMethod(svg, "remove")();
			URL.revokeObjectURL(url);
		}
	}
	if (widths[2] !== 21) throw new Error("External SVG style probe control was not visible");
	let fragment;
	try {
		fragment = await detectSVGFragmentPolicy(document, check);
	} catch (error) {
		check();
		reportFragmentError === null || reportFragmentError === void 0 || reportFragmentError(error);
	}
	let imports = {
		dataImports: false,
		fileLayers: "ordered",
		importLayers: "ordered"
	};
	if (widths[0] === 1) try {
		imports = await detectSVGImportPolicy(document, check);
	} catch (error) {
		check();
		reportImportError === null || reportImportError === void 0 || reportImportError(error);
	}
	let relativePaint;
	if (measureRelativePaint) try {
		relativePaint = await detectSVGRelativePaintBase(document, check);
	} catch (error) {
		check();
		reportRelativePaintError === null || reportRelativePaintError === void 0 || reportRelativePaintError(error);
	}
	return Object.assign({
		file: widths[0] === 1,
		page: widths[1] === 1,
		whole: widths[3] === 21,
		fragment,
		relativePaint
	}, imports);
}
async function detectSVGImportPolicy(document, check) {
	const name = uuid();
	const data = (css) => "data:text/css," + encodeURIComponent(css);
	const css = `@import url("${data(`.${name}-plain{display:none!important}`)}");@import url("${data(`.${name}-import-marker,.${name}-import-priority{display:none!important}`)}") layer(probe);@layer inlineprobe{.${name}-inline-marker,.${name}-inline-priority{display:none!important}}.${name}-inline-priority,.${name}-import-priority{display:block!important}`;
	const ids = [
		"plain",
		"inline-marker",
		"inline-priority",
		"import-marker",
		"import-priority",
		"control"
	];
	const groups = ids.map((id) => `<g id="${id}"><rect class="${name}-${id}" width="20" height="10"/><rect x="20" width="1" height="1"/></g>`).join("");
	const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${groups}</svg>`], { type: "image/svg+xml" }));
	const svg = readDOMMethod(document, "createElementNS")("http://www.w3.org/2000/svg", "svg");
	writeDOMProperty(readDOMProperty(svg, "style"), "cssText", "position:absolute!important;left:-9999px!important;opacity:0!important;display:block!important");
	let loaded = false;
	const uses = ids.map((id) => {
		const use = readDOMMethod(document, "createElementNS")("http://www.w3.org/2000/svg", "use");
		readDOMMethod(use, "setAttribute")("href", url + "#" + id);
		readDOMMethod(svg, "append")(use);
		return use;
	});
	const ready = () => {
		loaded = true;
	};
	readDOMMethod(uses[0], "addEventListener")("load", ready);
	try {
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(svg);
		const deadline = Date.now() + 5e3;
		let values = [];
		let measured = false;
		while (Date.now() < deadline) {
			check();
			values = uses.map((use) => readDOMProperty(readDOMMethod(use, "getBBox")(), "width"));
			if (values[5] === 21 && values.every((value) => value === 1 || value === 21) && (loaded || values[0] === 1 && values[3] === 1)) {
				measured = true;
				break;
			}
			await new Promise((resolve) => setTimeout(resolve, 0));
		}
		check();
		if (!measured) throw new Error("Native SVG data-import probe did not become ready (load=" + loaded + "; widths=" + values.join(",") + ")");
		const mode = (marker, priority) => marker === 21 ? "none" : priority === 1 ? "ordered" : "flat";
		return {
			dataImports: values[0] === 1,
			fileLayers: mode(values[1], values[2]),
			importLayers: mode(values[3], values[4])
		};
	} finally {
		readDOMMethod(uses[0], "removeEventListener")("load", ready);
		readDOMMethod(svg, "remove")();
		URL.revokeObjectURL(url);
	}
}
function createSVGStyleEnvironment(source, signal, copyLoadedFonts = true) {
	var _a;
	const baseURI = readDOMProperty(source, "baseURI");
	const baseHref = baseURI.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	const width = readOptionalDOMProperty(readDOMProperty(source, "defaultView"), "innerWidth") || 1024;
	const height = readOptionalDOMProperty(readDOMProperty(source, "defaultView"), "innerHeight") || 768;
	const fonts = [];
	if (copyLoadedFonts) (_a = readOptionalDOMMethod(readDOMProperty(source, "fonts"), "forEach")) === null || _a === void 0 || _a((font) => {
		if (readDOMProperty(font, "status") === "loaded") fonts.push(font);
	});
	let frame;
	let pending;
	let borrowedFontSet;
	let cancel;
	let resourcesLocked = false;
	let disposed = false;
	const lockResources = (document) => {
		if (resourcesLocked) return;
		const policy = Reflect.apply(readDOMProperty(document, "createElement"), document, ["meta"]);
		writeDOMProperty(policy, "httpEquiv", "Content-Security-Policy");
		writeDOMProperty(policy, "content", "img-src 'none'; style-src 'unsafe-inline'");
		readDOMMethod(readDOMProperty(document, "head"), "append")(policy);
		resourcesLocked = true;
	};
	const dispose = () => {
		disposed = true;
		signal === null || signal === void 0 || signal.removeEventListener("abort", dispose);
		cancel === null || cancel === void 0 || cancel();
		const currentFrame = frame;
		const fontSet = borrowedFontSet;
		frame = void 0;
		pending = void 0;
		borrowedFontSet = void 0;
		try {
			if (fontSet) {
				const removeFont = readDOMMethod(fontSet, "delete");
				fonts.forEach((font) => removeFont(font));
			}
		} finally {
			fonts.length = 0;
			if (currentFrame) readDOMMethod(currentFrame, "remove")();
		}
	};
	signal === null || signal === void 0 || signal.addEventListener("abort", dispose, { once: true });
	return {
		dispose,
		async measurePolicy(check, reportImportError, reportFragmentError, reportRelativePaintError, measureRelativePaint = false) {
			const document = await this.getDocument(true);
			try {
				return await detectSVGStylePolicy(document, check, reportImportError, reportFragmentError, reportRelativePaintError, measureRelativePaint);
			} finally {
				lockResources(document);
			}
		},
		getDocument(trustedProbe = false) {
			if (disposed) return Promise.reject((signal === null || signal === void 0 ? void 0 : signal.aborted) ? signal.reason : /* @__PURE__ */ new Error("SVG style environment has been disposed"));
			if (signal === null || signal === void 0 ? void 0 : signal.aborted) {
				dispose();
				return Promise.reject(signal.reason);
			}
			if (!pending) pending = new Promise((resolve, reject) => {
				frame = readDOMMethod(document, "createElement")("iframe");
				const ownFrame = frame;
				readDOMMethod(ownFrame, "setAttribute")("sandbox", "allow-same-origin");
				readDOMMethod(ownFrame, "setAttribute")("aria-hidden", "true");
				writeDOMProperty(readDOMProperty(ownFrame, "style"), "cssText", `position:fixed!important;left:-99999px!important;top:0!important;width:${width}px!important;height:${height}px!important;opacity:0!important;border:0!important;pointer-events:none!important`);
				let settled = false;
				const finish = (outcome) => {
					if (settled) return;
					settled = true;
					clearTimeout(timer);
					signal === null || signal === void 0 || signal.removeEventListener("abort", abort);
					writeDOMProperty(ownFrame, "onload", null);
					cancel = void 0;
					if ("error" in outcome) {
						readDOMMethod(ownFrame, "remove")();
						reject(outcome.error);
					} else resolve(outcome.document);
				};
				const abort = () => finish({ error: (signal === null || signal === void 0 ? void 0 : signal.aborted) ? signal.reason : new DOMException("Capture aborted", "AbortError") });
				const timer = setTimeout(() => finish({ error: /* @__PURE__ */ new Error("SVG style environment did not become ready") }), 5e3);
				cancel = abort;
				writeDOMProperty(ownFrame, "onload", () => {
					try {
						const result = readDOMProperty(ownFrame, "contentDocument");
						if (!result || !readDOMMethod(result, "querySelector")("meta[data-svg-style-policy]")) return;
						if (readDOMProperty(result, "baseURI") !== baseURI) throw new Error("SVG style environment could not preserve the source base URI");
						const fontSet = readDOMProperty(result, "fonts");
						fonts.splice(0).forEach((font) => {
							try {
								readDOMMethod(fontSet, "add")(font);
								fonts.push(font);
								borrowedFontSet = fontSet;
							} catch (error) {
								if ((error === null || error === void 0 ? void 0 : error.name) !== "InvalidModificationError") throw error;
							}
						});
						finish({ document: result });
					} catch (error) {
						finish({ error });
					}
				});
				signal === null || signal === void 0 || signal.addEventListener("abort", abort, { once: true });
				if (signal === null || signal === void 0 ? void 0 : signal.aborted) {
					abort();
					return;
				}
				writeDOMProperty(ownFrame, "srcdoc", `<!doctype html><base href="${baseHref}"><meta data-svg-style-policy http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline' data:; img-src blob:; font-src data:; base-uri 'none'; form-action 'none'"><style>html,body{margin:0;overflow:hidden}</style><body></body>`);
				readDOMMethod(readDOMProperty(document, "documentElement"), "append")(ownFrame);
			});
			return trustedProbe ? pending : pending.then((document) => {
				if (disposed || (signal === null || signal === void 0 ? void 0 : signal.aborted)) throw (signal === null || signal === void 0 ? void 0 : signal.aborted) ? signal.reason : /* @__PURE__ */ new Error("SVG style environment has been disposed");
				lockResources(document);
				return document;
			});
		}
	};
}
async function freezeSVGFragmentStyles(original, copy, styleRoot, host, document, policy, resolveURLs, pageStyles, prepareFonts, reportFontError, prepareFileStyle, fileBase, fileURL, measureStylesheetPaint, rebaseInactiveFill = false) {
	const view = readDOMProperty(document, "defaultView") || window;
	const container = readDOMMethod(document, "createElement")("div");
	const ownStyle = readDOMProperty(host, "style");
	copyDOMCollection(readDOMProperty(host, "attributes")).forEach((attribute) => readDOMMethod(readDOMProperty(container, "style"), "setProperty")(readDOMProperty(attribute, "localName"), readDOMProperty(attribute, "value"), "important"));
	copyDOMCollection(ownStyle).forEach((name) => readDOMMethod(readDOMProperty(container, "style"), "setProperty")(name, readDOMMethod(ownStyle, "getPropertyValue")(name), "important"));
	for (let parent = readDOMProperty(host, "parentElement"); parent; parent = readDOMProperty(parent, "parentElement")) {
		const style = readDOMProperty(parent, "style");
		if (!style) continue;
		copyDOMCollection(style).forEach((name) => {
			if (name.startsWith("--") && !readDOMMethod(readDOMProperty(container, "style"), "getPropertyValue")(name)) readDOMMethod(readDOMProperty(container, "style"), "setProperty")(name, readDOMMethod(style, "getPropertyValue")(name), "important");
		});
	}
	readDOMMethod(readDOMProperty(container, "style"), "setProperty")("position", "absolute", "important");
	readDOMMethod(readDOMProperty(container, "style"), "setProperty")("left", "-9999px", "important");
	readDOMMethod(readDOMProperty(container, "style"), "setProperty")("opacity", "0", "important");
	const shadow = readDOMMethod(container, "attachShadow")({ mode: "open" });
	let paintRules = relativePaintRules();
	let stylesheetRules;
	if (policy.file || policy.page) {
		const sheet = new (readDOMProperty(view, "CSSStyleSheet"))();
		let css = policy.page ? pageStyles() : copyDOMCollection(readDOMMethod(styleRoot, "querySelectorAll")("style")).filter((style) => !readDOMMethod(style, "getAttribute")("type") || readDOMMethod(style, "getAttribute")("type").trim().toLowerCase() === "text/css").map((style) => {
			const text = resolveURLs(readDOMProperty(style, "textContent") || "", style);
			const media = readDOMMethod(style, "getAttribute")("media");
			return media && media !== "all" ? `@media ${media}{${text}}` : text;
		}).join("\n");
		const canFreezeStylesheetPaint = fileURL != null && !policy.page && css.includes("!") && !css.includes("@");
		let complete = pageStyles.complete;
		if (!policy.page) {
			const prepared = await prepareFileStyle(css);
			css = prepared.text;
			complete = prepared.complete;
			if (policy.relativePaint === "file" || canFreezeStylesheetPaint) complete = complete && !readDOMMethod(styleRoot, "querySelector")("link,style[disabled],style[title],style[scoped]") && !copyDOMCollection(readDOMProperty(styleRoot, "childNodes")).some((node) => readDOMProperty(node, "nodeType") === Node.PROCESSING_INSTRUCTION_NODE);
		}
		readDOMMethod(sheet, "replaceSync")(css);
		if (policy.relativePaint === "file") {
			paintRules = relativePaintRules(sheet);
			if (!complete) paintRules.unknown = true;
		}
		if (canFreezeStylesheetPaint && complete) {
			const rules = stylesheetPaintRules(sheet);
			if (!rules.unknown && rules.rules.some((rule) => rule.fill)) stylesheetRules = rules;
		}
		const removeFontFaces = (parent) => {
			for (let index = readDOMProperty(readDOMProperty(parent, "cssRules"), "length") - 1; index >= 0; index--) {
				const rule = readDOMProperty(readDOMProperty(parent, "cssRules"), index);
				if (readDOMProperty(rule, "type") === CSSRule.FONT_FACE_RULE) readDOMMethod(parent, "deleteRule")(index);
				else if (hasDOMProperty("cssRules", rule)) removeFontFaces(rule);
			}
		};
		removeFontFaces(sheet);
		writeDOMProperty(shadow, "adoptedStyleSheets", [sheet]);
	}
	let fragment = readDOMMethod(document, "importNode")(original, true);
	const neutralizeStyles = (root) => readDOMMethod(readDOMMethod(root, "querySelectorAll")("style"), "forEach")((node) => {
		if (readDOMProperty(node, "textContent")) writeDOMProperty(node, "textContent", "/* stylesheet evaluated in the native scope */");
	});
	readDOMMethod(readDOMMethod(fragment, "querySelectorAll")("style"), "forEach")((node) => readDOMMethod(node, "remove")());
	readDOMMethod(shadow, "append")(fragment);
	readDOMMethod(readDOMProperty(document, "documentElement"), "append")(container);
	try {
		const rebaseRelativePaint = policy.relativePaint === "file" && !paintRules.unknown;
		const originals = rebaseRelativePaint || stylesheetRules ? [original, ...copyDOMCollection(readDOMMethod(original, "querySelectorAll")("*"))].filter((node) => readDOMProperty(node, "localName") !== "style") : [];
		const animated = originals.length > 0 && (originals.some((node) => [
			"animate",
			"animateColor",
			"set"
		].includes(readDOMProperty(node, "localName"))) || !!readDOMMethod(styleRoot, "querySelector")("animate,animateColor,set"));
		let sources = [fragment, ...copyDOMCollection(readDOMMethod(fragment, "querySelectorAll")("*"))];
		const targets = [copy, ...copyDOMCollection(readDOMMethod(copy, "querySelectorAll")("*"))].filter((node) => readDOMProperty(node, "localName") !== "style");
		const fontCSS = await prepareFonts(sources.map((source) => readDOMProperty(readDOMMethod(view, "getComputedStyle")(source), "fontFamily")));
		if (fontCSS) {
			let installed = installedFontCSS.get(document);
			if (!installed) {
				installed = /* @__PURE__ */ new Set();
				installedFontCSS.set(document, installed);
			}
			if (!installed.has(fontCSS)) {
				const fonts = readDOMMethod(document, "createElement")("style");
				writeDOMProperty(fonts, "textContent", fontCSS);
				readDOMMethod(readDOMProperty(document, "head"), "append")(fonts);
				installed.add(fontCSS);
			}
			const requested = new Set(sources.map((source) => {
				const style = readDOMMethod(view, "getComputedStyle")(source);
				return readDOMProperty(style, "font") || `${readDOMProperty(style, "fontSize")} ${readDOMProperty(style, "fontFamily")}`;
			}));
			await Promise.all(Array.from(requested, (font) => readDOMMethod(readDOMProperty(document, "fonts"), "load")(font).catch(reportFontError)));
			const ready = readDOMMethod(fragment, "cloneNode")(true);
			readDOMMethod(fragment, "replaceWith")(ready);
			fragment = ready;
			sources = [fragment, ...copyDOMCollection(readDOMMethod(fragment, "querySelectorAll")("*"))];
		}
		const stylesheetFills = [];
		const rebasedPaint = rebaseRelativePaint && !animated ? /* @__PURE__ */ new WeakMap() : void 0;
		sources.forEach((source, index) => {
			const style = readDOMMethod(view, "getComputedStyle")(source);
			const target = targets[index];
			const targetStyle = readDOMProperty(target, "style");
			const originalNode = originals[index];
			const parent = rebasedPaint && readDOMProperty(source, "parentElement");
			const parentPaint = parent && (rebasedPaint === null || rebasedPaint === void 0 ? void 0 : rebasedPaint.get(parent));
			const inherited = parentPaint && originalNode && parentPaint.original === readDOMProperty(originalNode, "parentElement") ? parentPaint : void 0;
			copyDOMCollection(style).forEach((name) => {
				let value = readDOMMethod(style, "getPropertyValue")(name);
				if ((name === "fill" || name === "stroke") && (!animated || name === "fill" && rebaseInactiveFill) && originalNode && originals.length === sources.length) {
					if (rebaseRelativePaint) {
						const rebased = rebaseSVGRelativePaint(value, source, originalNode, name, () => fileBase(originalNode), paintRules, inherited === null || inherited === void 0 ? void 0 : inherited[name]);
						if (rebasedPaint && rebased !== value) {
							const result = rebasedPaint.get(source) || { original: originalNode };
							result[name] = {
								computed: value,
								rebased
							};
							rebasedPaint.set(source, result);
						}
						value = rebased;
					}
					if (name === "fill" && !animated && stylesheetRules && fileURL && freezeStylesheetPaint(value, source, originalNode, name, fileURL, stylesheetRules) !== value) stylesheetFills.push(targetStyle);
				}
				readDOMMethod(targetStyle, "setProperty")(name, value, "important");
			});
		});
		if (stylesheetFills.length && await measureStylesheetPaint() === false) stylesheetFills.forEach((style) => readDOMMethod(style, "setProperty")("fill", "none", "important"));
		neutralizeStyles(copy);
	} finally {
		readDOMMethod(container, "remove")();
	}
}
// node_modules/html-to-image/es/svg-pattern-paint.js
var namespace$2 = "http://www.w3.org/2000/svg";
function explicitSVGFill(value) {
	const urls = [];
	const marker = "__hti_direct_pattern__";
	const prefix = `url("${marker}")`;
	const marked = rewriteSVGStyleURLs(value, (url) => {
		urls.push(url);
		return marker;
	}).trim();
	if (urls.length !== 1 || !marked.startsWith(prefix)) return void 0;
	const fallback = marked.slice(prefix.length).trim();
	if (!/\\|\b(?:var|attr|env|currentcolor)\b/i.test(fallback) && (fallback === "none" || readDOMMethod(CSS, "supports")("color", fallback)) && readDOMMethod(CSS, "supports")("fill", value)) return {
		url: urls[0],
		fallback
	};
}
async function detectDirectSVGPatternPaint(document, check) {
	const view = readDOMProperty(document, "defaultView");
	if (!view || readDOMProperty(view, "innerWidth") < 30 || readDOMProperty(view, "innerHeight") < 6) return void 0;
	const pattern = (id) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="green"/></pattern>`;
	const external = uuid(), local = uuid();
	const root = readDOMMethod(document, "createElementNS")(namespace$2, "svg");
	const url = URL.createObjectURL(new Blob([`<svg xmlns="${namespace$2}"><defs>${pattern(external)}</defs><g id="solid"><rect width="6" height="6" fill="green"/></g></svg>`], { type: "image/svg+xml" }));
	try {
		readDOMMethod(root, "setAttribute")("style", "position:absolute!important;left:0!important;top:0!important;width:30px!important;height:6px!important");
		writeDOMProperty(root, "innerHTML", `<defs>${pattern(local)}</defs>` + [
			`url(${url}#${external}) none`,
			`url(#${local}) none`,
			"none",
			`url(${url}#missing) none`
		].map((fill, i) => `<rect x="${i * 6}" width="6" height="6" fill="${fill}" pointer-events="visiblePainted"/>`).join("") + `<use x="24" href="${url}#solid" pointer-events="visiblePainted"/>`);
		const tiles = copyDOMCollection(readDOMProperty(root, "children")).slice(1);
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(root);
		const deadline = Date.now() + 1e3;
		let previous = null;
		while (Date.now() < deadline) {
			check();
			const hits = tiles.map((tile, i) => readDOMMethod(document, "elementFromPoint")(i * 6 + 3, 3) === tile);
			if (hits[1] && hits[4]) {
				const result = hits[2] || hits[3] ? void 0 : hits[0];
				if (result === previous) return result;
				previous = result;
			} else previous = null;
			await new Promise((resolve) => setTimeout(resolve, 16));
		}
		check();
		return;
	} finally {
		readDOMMethod(root, "remove")();
		URL.revokeObjectURL(url);
	}
}
// node_modules/html-to-image/es/svg-smil-policy.js
var namespace$1 = "http://www.w3.org/2000/svg";
var animations = "animate,animateColor,animateTransform,animateMotion,set,discard,mpath";
var selfPointerEvent = /^([A-Za-z_]\w*(?:-[\w-]+)?)\.(click|mouseover|mouseout)([+-]\d+(?:\.\d+)?(?:h|min|ms|s)?)?$/;
function hasExternalConstantFillSet(original, root) {
	if (readDOMProperty(root, "nodeType") !== Node.DOCUMENT_NODE) return false;
	const svg = readDOMProperty(root, "documentElement");
	if (readDOMProperty(svg, "namespaceURI") !== namespace$1 || readDOMProperty(svg, "localName") !== "svg" || readDOMProperty(original, "namespaceURI") !== namespace$1 || readDOMProperty(original, "localName") !== "symbol" || readDOMProperty(original, "parentElement") !== svg || copyDOMCollection(readDOMMethod(original, "querySelectorAll")("*")).some((element) => readDOMProperty(element, "namespaceURI") !== namespace$1)) return false;
	const nodes = copyDOMCollection(readDOMMethod(root, "querySelectorAll")(animations));
	if (nodes.length !== 1) return false;
	const set = nodes[0];
	const attributes = copyDOMCollection(readDOMProperty(set, "attributes"));
	if (readDOMProperty(set, "localName") !== "set" || readDOMProperty(set, "namespaceURI") !== namespace$1 || readDOMProperty(set, "parentElement") !== svg || readDOMProperty(readDOMProperty(set, "childNodes"), "length") !== 0 || attributes.some((attribute) => readDOMProperty(attribute, "namespaceURI")) || attributes.map((attribute) => readDOMProperty(attribute, "name")).sort().join(",") !== "attributeName,begin,href,to" || readDOMMethod(set, "getAttribute")("attributeName") !== "fill" || readDOMMethod(set, "getAttribute")("begin") !== "0s" || ![
		"red",
		"green",
		"blue",
		"black",
		"white"
	].includes(readDOMMethod(set, "getAttribute")("to") || "")) return false;
	const href = readDOMMethod(set, "getAttribute")("href") || "";
	if (!/^#[A-Za-z_][\w.-]*$/.test(href)) return false;
	const targets = copyDOMCollection(readDOMMethod(root, "querySelectorAll")("[id]")).filter((element) => readDOMMethod(element, "getAttribute")("id") === href.slice(1));
	return targets.length === 1 && readDOMProperty(targets[0], "namespaceURI") === namespace$1 && readDOMProperty(targets[0], "localName") === "rect" && readDOMMethod(original, "contains")(targets[0]);
}
function safeConstantFillDependency(root, id, patternSets, isolatedHTTPDocument = false) {
	const wholeDocument = readDOMProperty(root, "nodeType") === Node.DOCUMENT_NODE;
	const isolated = isolatedHTTPDocument && wholeDocument;
	const pointerTarget = (value) => {
		const [first, ...alternatives] = isolated ? value.split(";") : [value];
		const match = selfPointerEvent.exec(isolated ? first.trim() : first);
		if (!match) return void 0;
		const [, target, event, offset] = match;
		if (isolated) return alternatives.every((timing) => {
			var _a;
			return ((_a = selfPointerEvent.exec(timing.trim())) === null || _a === void 0 ? void 0 : _a[1]) === target;
		}) ? target : void 0;
		if (patternSets === "ignores-dashed-click" && event === "click" && !offset && target.includes("-")) return target;
	};
	if (wholeDocument && copyDOMCollection(readDOMProperty(root, "childNodes")).some((node) => {
		const type = readDOMProperty(node, "nodeType");
		return type === Node.DOCUMENT_TYPE_NODE || type === Node.PROCESSING_INSTRUCTION_NODE;
	})) return false;
	const documentRoot = wholeDocument ? readDOMProperty(root, "documentElement") : root;
	const elements = [documentRoot, ...copyDOMCollection(readDOMMethod(documentRoot, "querySelectorAll")("*"))];
	const allowed = {
		svg: [
			"xmlns",
			"width",
			"height",
			"viewBox"
		],
		defs: [],
		pattern: [
			"id",
			"x",
			"y",
			"width",
			"height",
			"patternUnits",
			"patternContentUnits"
		],
		rect: [
			"id",
			"x",
			"y",
			"width",
			"height",
			"fill"
		],
		set: [
			"attributeName",
			"begin",
			"to"
		]
	};
	if (elements.some((element) => {
		const name = readDOMProperty(element, "localName"), names = allowed[name];
		if (readDOMProperty(element, "namespaceURI") !== namespace$1 || !Array.isArray(names)) return true;
		return copyDOMCollection(readDOMProperty(element, "attributes")).some((attribute) => {
			const key = readDOMProperty(attribute, "name"), value = readDOMProperty(attribute, "value");
			if (!names.includes(key)) return true;
			if (key === "xmlns") return value !== namespace$1;
			if (readDOMProperty(attribute, "namespaceURI")) return true;
			if (key === "id") return !/^[A-Za-z_][\w.-]*$/.test(value);
			if (key === "attributeName") return value !== "fill";
			if (key === "begin") return value !== "0s" && value !== "indefinite" && !pointerTarget(value);
			if (key === "fill" || key === "to") return ![
				"red",
				"green",
				"blue",
				"black",
				"white"
			].includes(value);
			if (key === "patternUnits" || key === "patternContentUnits") return !["userSpaceOnUse", "objectBoundingBox"].includes(value);
			if (key === "viewBox") return !/^[-\d.]+(?:[ ,]+[-\d.]+){3}$/.test(value);
			return !/^-?\d+(?:\.\d+)?$/.test(value);
		});
	})) return false;
	const targets = elements.filter((element) => readDOMMethod(element, "getAttribute")("id") === id);
	if (targets.length !== 1 || readDOMProperty(targets[0], "localName") !== "pattern") return false;
	const sets = elements.filter((element) => readDOMProperty(element, "localName") === "set");
	if (!sets.length) return true;
	if (!patternSets || sets.length !== 1 && !isolated) return false;
	const ids = /* @__PURE__ */ new Map();
	elements.forEach((element) => {
		const name = readDOMMethod(element, "getAttribute")("id");
		if (name) ids.set(name, (ids.get(name) || 0) + 1);
	});
	return sets.every((set) => {
		const parent = readDOMProperty(set, "parentElement");
		if (!parent || readDOMProperty(parent, "localName") !== "rect" || readDOMProperty(parent, "parentElement") !== targets[0] || readDOMProperty(readDOMProperty(set, "childNodes"), "length") !== 0 || copyDOMCollection(readDOMProperty(set, "attributes")).map((attribute) => readDOMProperty(attribute, "name")).sort().join(",") !== "attributeName,begin,to") return false;
		const eventTarget = pointerTarget(readDOMMethod(set, "getAttribute")("begin") || "");
		if (!eventTarget) return sets.length === 1;
		return readDOMMethod(parent, "getAttribute")("id") === eventTarget && ids.get(eventTarget) === 1;
	});
}
/** Compare the same event-base syntax with and without an explicit offset. */
function svgIgnoresDashedClickTiming(document) {
	const view = readDOMProperty(document, "defaultView");
	if (!view) return false;
	const create = readDOMMethod(document, "createElementNS");
	const svg = create(namespace$1, "svg");
	const target = (suffix, offset) => {
		const id = "timing-" + uuid() + "-" + suffix;
		const rect = create(namespace$1, "rect");
		const animation = create(namespace$1, "set");
		const setRect = readDOMMethod(rect, "setAttribute");
		setRect("id", id);
		setRect("width", "2");
		setRect("height", "2");
		setRect("fill", "green");
		const setTiming = readDOMMethod(animation, "setAttribute");
		setTiming("attributeName", "fill");
		setTiming("to", "blue");
		setTiming("begin", id + ".click" + offset);
		setTiming("dur", "10s");
		readDOMMethod(rect, "append")(animation);
		return {
			rect,
			animation
		};
	};
	const dashed = target("plain", "");
	const control = target("offset", "+0s");
	const color = (rect) => readDOMMethod(readDOMMethod(view, "getComputedStyle")(rect), "getPropertyValue")("fill");
	readDOMMethod(svg, "append")(dashed.rect, control.rect);
	try {
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(svg);
		readDOMMethod(svg, "pauseAnimations")();
		readDOMMethod(svg, "setCurrentTime")(1);
		if (color(dashed.rect) !== "rgb(0, 128, 0)" || color(control.rect) !== "rgb(0, 128, 0)") return false;
		readDOMMethod(dashed.rect, "dispatchEvent")(new MouseEvent("click", { bubbles: true }));
		readDOMMethod(control.rect, "dispatchEvent")(new MouseEvent("click", { bubbles: true }));
		readDOMMethod(svg, "setCurrentTime")(2);
		if (color(dashed.rect) !== "rgb(0, 128, 0)" || color(control.rect) !== "rgb(0, 0, 255)" || readDOMMethod(control.animation, "getStartTime")() !== 1) return false;
		try {
			readDOMMethod(dashed.animation, "getStartTime")();
			return false;
		} catch (error) {
			return error.name === "InvalidStateError";
		}
	} catch (_a) {
		return false;
	} finally {
		readDOMMethod(svg, "remove")();
	}
}
async function detectExternalConstantFillSet(document, check, signal) {
	if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
	const id = uuid();
	const create = (name, attributes = {}) => {
		const element = readDOMMethod(document, "createElementNS")(namespace$1, name);
		Object.entries(attributes).forEach(([key, value]) => readDOMMethod(element, "setAttribute")(key, value));
		return element;
	};
	const svg = create("svg", {
		width: "20",
		height: "40"
	});
	const urls = [];
	const release = () => {
		readDOMMethod(svg, "remove")();
		urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
	};
	signal === null || signal === void 0 || signal.addEventListener("abort", release, { once: true });
	try {
		const symbol = (name, target, fill) => `<symbol id="${name}" viewBox="0 0 20 40"><rect id="${target}" width="20" height="20" fill="${fill}"/><rect x="0" y="30" width="2" height="2" fill="green"/></symbol>`;
		const blob = (xml) => {
			const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
			urls.push(url);
			return url;
		};
		const plain = blob(`<svg xmlns="${namespace$1}">${symbol("shape", id + "p", "none")}${symbol("green", id + "g", "green")}</svg>`);
		const animated = blob(`<svg xmlns="${namespace$1}">${symbol("shape", id + "a", "none")}<set href="#${id}a" attributeName="fill" to="green" begin="0s"/></svg>`);
		writeDOMProperty(readDOMProperty(svg, "style"), "cssText", "position:absolute;left:0;top:0;width:20px;height:40px");
		const local = create("g");
		const rect = create("rect", {
			id: id + "i",
			width: "20",
			height: "20",
			fill: "none"
		});
		readDOMMethod(local, "append")(rect, create("rect", {
			x: "0",
			y: "30",
			width: "2",
			height: "2",
			fill: "green"
		}));
		readDOMMethod(svg, "append")(local, create("set", {
			href: "#" + id + "i",
			attributeName: "fill",
			to: "green",
			begin: "0s"
		}));
		const uses = [
			plain + "#shape",
			plain + "#green",
			animated + "#shape"
		].map((href) => {
			const use = create("use", {
				href,
				width: "20",
				height: "40"
			});
			readDOMMethod(readDOMProperty(use, "style"), "setProperty")("pointer-events", "visiblePainted", "important");
			readDOMMethod(svg, "append")(use);
			return use;
		});
		uses.push(local);
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(svg);
		const deadline = Date.now() + 5e3;
		let previous;
		while (Date.now() < deadline) {
			check();
			if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
			const hits = uses.map((use) => {
				uses.forEach((other) => writeDOMProperty(readDOMProperty(other, "style"), "display", other === use ? "inline" : "none"));
				return {
					target: readDOMMethod(use, "contains")(readDOMMethod(document, "elementFromPoint")(10, 10)),
					sentinel: readDOMMethod(use, "contains")(readDOMMethod(document, "elementFromPoint")(1, 31))
				};
			});
			const qualified = hits.every((hit) => hit.sentinel) && !hits[0].target && hits[1].target && hits[3].target;
			if (qualified && previous === hits[2].target) return hits[2].target;
			previous = qualified ? hits[2].target : void 0;
			await new Promise((resolve) => setTimeout(resolve, 16));
		}
		check();
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
		throw new Error("SVG constant-set paint controls did not become ready");
	} finally {
		signal === null || signal === void 0 || signal.removeEventListener("abort", release);
		release();
	}
}
// node_modules/html-to-image/es/css-list.js
function splitCssList(text) {
	const result = [];
	let start = 0, depth = 0, quote = "", escaped = false;
	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (escaped) {
			escaped = false;
			continue;
		}
		if (char === String.fromCharCode(92)) {
			escaped = true;
			continue;
		}
		if (quote) {
			if (char === quote) quote = "";
			continue;
		}
		if (char === "\"" || char === "'") {
			quote = char;
			continue;
		}
		if (char === "(" || char === "[") depth++;
		if (char === ")" || char === "]") depth--;
		if (char === "," && !depth) {
			result.push(text.slice(start, i));
			start = i + 1;
		}
	}
	result.push(text.slice(start));
	return result.map((part) => part.trim());
}
// node_modules/html-to-image/es/snapshot-density.js
var geometry$2 = [
	"width",
	"height",
	"top",
	"right",
	"bottom",
	"left",
	"margin-top",
	"margin-right",
	"margin-bottom",
	"margin-left",
	"padding-top",
	"padding-right",
	"padding-bottom",
	"padding-left",
	"border-top-width",
	"border-right-width",
	"border-bottom-width",
	"border-left-width"
];
var pixels$3 = /^-?\d+(?:\.\d+)?px$/;
var radiusPixels = /^(?:\d+(?:\.\d+)?px\s*){1,2}$/;
var initial$3 = (value, expected) => !value || value === expected;
var responsive$1 = /(?:var|env|attr|calc|min|max|clamp|anchor|anchor-size)\s*\(|(?:\d|\.)(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|r?em|ex|ch|r?lh)\b|\\/i;
var pseudoProperties = /* @__PURE__ */ new Set([
	"all",
	"content",
	"display",
	"float",
	"position",
	"left",
	"top",
	"width",
	"height",
	"margin",
	"margin-top",
	"margin-right",
	"margin-bottom",
	"margin-left",
	"overflow",
	"overflow-x",
	"overflow-y",
	"scroll-snap-align",
	"scroll-margin-left",
	"scroll-margin-right",
	"scroll-margin-top",
	"scroll-margin-bottom"
]);
function safeDensityRules(rules, root) {
	return Array.from(rules).every((rule) => {
		var _a;
		if (rule.type === CSSRule.STYLE_RULE) {
			const item = rule;
			if (((_a = item.cssRules) === null || _a === void 0 ? void 0 : _a.length) || !/^\.u[a-z0-9]+::(?:before|after)$/.test(item.selectorText)) return false;
			const origin = item.selectorText.replace(/::(?:before|after)$/, "");
			if (root.querySelectorAll(origin).length !== 1) return false;
			const style = root.ownerDocument.createElementNS("http://www.w3.org/1999/xhtml", "div").style;
			style.cssText = item.cssText.slice(item.cssText.indexOf("{") + 1, -1);
			const value = (name) => style.getPropertyValue(name);
			return ["\"\"", "''"].includes(value("content")) && [
				"",
				"initial",
				"static"
			].includes(value("position")) && value("display") === "block" && value("float") === "left" && value("width") === "100%" && value("height") === "1px" && value("margin-top") === "0px" && value("margin-left") === "0px" && value("margin-right") === "-100%" && value("margin-bottom") === "-1px" && value("overflow-x") === "hidden" && value("overflow-y") === "hidden" && ["start", "start start"].includes(value("scroll-snap-align")) && [
				"left",
				"right",
				"top",
				"bottom"
			].every((side) => pixels$3.test(value("scroll-margin-" + side))) && Array.from(style).every((name) => value(name) === "initial" && style.getPropertyPriority(name) === "important" || name === "all" && value(name) === "" && [
				"position",
				"transform",
				"background-color",
				"font-family",
				"box-shadow",
				"filter",
				"opacity",
				"animation-name"
			].every((reset) => value(reset) === "initial" && style.getPropertyPriority(reset) === "important") || name !== "all" && pseudoProperties.has(name) && style.getPropertyPriority(name) === "important" && !responsive$1.test(value(name)) && !/[a-z-]+\s*\(/i.test(value(name)));
		}
		const group = rule;
		return /^@layer(?:\s+[\w.-]+)?\s*\{/.test(rule.cssText) && !!group.cssRules && safeDensityRules(group.cssRules, root);
	});
}
function hasStableRasterGeometry(root, rulesSafe, transparent, requireFractionalGeometry, embeddedImage, allowStaticRoot = false) {
	const bitmap = embeddedImage === null || embeddedImage === void 0 ? void 0 : embeddedImage.node;
	const rootImage = root.localName === "img";
	if (!rulesSafe || !rootImage && root.style.position !== "absolute" && !(allowStaticRoot && root.style.position === "static") && !((transparent || bitmap) && root.style.position === "relative")) return false;
	let fractionalGeometry = false;
	const nodes = [root, ...Array.from(root.querySelectorAll("*"))];
	if (nodes.length > 128) return false;
	if (requireFractionalGeometry && !nodes.some((node) => geometry$2.some((name) => {
		const text = node.style.getPropertyValue(name);
		return pixels$3.test(text) && !Number.isInteger(parseFloat(text));
	}))) return false;
	for (let index = 0; index < nodes.length; index += 1) {
		const node = nodes[index];
		const image = rootImage && index === 0;
		const style = node.style;
		const value = (name) => style.getPropertyValue(name);
		const background = value("background-image");
		const ordinaryGradient = transparent && /^linear-gradient\(/i.test(background) && splitCssList(background).length === 1;
		if (Array.from(style).includes("all") || responsive$1.test(node.getAttribute("style") || "") || !image && node !== bitmap && ![
			"div",
			"span",
			"p",
			"section",
			"article",
			"main",
			"aside",
			"header",
			"footer"
		].includes(node.localName) || !["block", "inline-block"].includes(value("display")) || ![
			"static",
			"relative",
			"absolute"
		].includes(value("position")) || !pixels$3.test(value("width")) || !pixels$3.test(value("height")) || ![
			"",
			"1",
			"normal"
		].includes(value("zoom")) || !initial$3(value("opacity"), "1") || !initial$3(value("float"), "none") || !initial$3(value("clear"), "none") || !initial$3(value("column-count"), "auto") || !initial$3(value("column-width"), "auto") || !initial$3(value("animation-name"), "none") || !initial$3(value("content-visibility"), "visible") || !initial$3(value("writing-mode"), "horizontal-tb") || !initial$3(value("direction"), "ltr") || !initial$3(value("mix-blend-mode"), "normal") || !initial$3(value("clip"), "auto") || ![
			"",
			"normal",
			"none"
		].includes(value("content")) || ![
			"",
			"normal",
			"auto"
		].includes(value("position-anchor")) || !initial$3(value("anchor-name"), "none") || !initial$3(value("position-area"), "none") || !initial$3(value("will-change"), "auto") || !initial$3(value("contain"), "none") && !((image || node === bitmap && (embeddedImage === null || embeddedImage === void 0 ? void 0 : embeddedImage.sizeContainment)) && value("contain") === "size") || !initial$3(value("container-type"), "normal") || !initial$3(value("transform-style"), "flat") || !initial$3(value("visibility"), "visible") || !initial$3(value("z-index"), "auto") || !initial$3(value("isolation"), "auto") && !(transparent && index === 0 && value("isolation") === "isolate") || !initial$3(background, "none") && !ordinaryGradient || value("display") === "inline-block" && value("vertical-align") !== "top" || ["auto", "scroll"].some((kind) => value("overflow-x") === kind || value("overflow-y") === kind) && (value("scrollbar-width") !== "none" || value("overflow-anchor") !== "none") || [
			"transform",
			"translate",
			"scale",
			"rotate",
			"perspective",
			"offset-path",
			"filter",
			"backdrop-filter",
			"box-shadow",
			"text-shadow",
			"clip-path",
			"border-image-source",
			"mask-image",
			"mask-border-source",
			"-webkit-mask-box-image-source",
			"-webkit-box-reflect"
		].some((name) => !initial$3(value(name), "none")) || ["mask-border", "-webkit-mask-box-image"].some((name) => value(name) && !/^none(?:\s|$)/.test(value(name))) || Array.from(style).some((name) => name.startsWith("--") || name.includes("radius") && !/^(?:0(?:px|%)?\s*)*$/.test(value(name)) && !(transparent && (node !== bitmap || (embeddedImage === null || embeddedImage === void 0 ? void 0 : embeddedImage.rounded)) && index > 0 && radiusPixels.test(value(name))) || responsive$1.test(value(name)) || !(/^corner-.*-shape$/.test(name) && value(name) === "superellipse(1)") && (value(name).match(/[a-z-]+\s*\(/gi) || []).some((match) => !/^rgba?\s*\($/i.test(match) && !(ordinaryGradient && name === "background-image" && /^linear-gradient\($/i.test(match))))) return false;
		for (let property = 0; property < geometry$2.length; property += 1) {
			const name = geometry$2[property];
			const text = value(name);
			if (text && text !== "auto" && !pixels$3.test(text)) return false;
			if ((name.startsWith("margin-") || name.startsWith("padding-") || name.startsWith("border-")) && text && parseFloat(text) !== 0) return false;
			if (pixels$3.test(text) && !Number.isInteger(parseFloat(text))) fractionalGeometry = true;
		}
		if (Array.from(node.childNodes).some((child) => child.nodeType === Node.CDATA_SECTION_NODE)) return false;
		if (Array.from(node.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && (child.textContent || "").length > 0) && (Array.from(node.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && /[^\t\n\r\x20-\x7e]/.test(child.textContent || "")) || value("font-family") !== "monospace" || value("white-space") !== "pre" || ![
			"",
			"normal",
			"400"
		].includes(value("font-weight")) || !initial$3(value("font-style"), "normal") || ![
			"",
			"normal",
			"100%"
		].includes(value("font-stretch")) || !initial$3(value("font-variant"), "normal") || !initial$3(value("text-transform"), "none") || !initial$3(value("text-decoration-line"), "none") || !initial$3(value("text-indent"), "0px") || ![
			"",
			"normal",
			"0px"
		].includes(value("word-spacing")) || !initial$3(value("line-break"), "auto") || !initial$3(value("word-break"), "normal") || !initial$3(value("overflow-wrap"), "normal") || !pixels$3.test(value("font-size")) || !pixels$3.test(value("line-height")) || ![
			"",
			"normal",
			"0px"
		].includes(value("letter-spacing")) || !initial$3(value("font-variation-settings"), "normal") || !initial$3(value("font-feature-settings"), "normal"))) return false;
	}
	return !requireFractionalGeometry || fractionalGeometry;
}
/** Synchronous final-snapshot qualification; no nodes leave the caller. */
function canScaleSnapshot(root, rulesSafe, transparent = false, videoFrame) {
	return hasStableRasterGeometry(root, rulesSafe, transparent, true, videoFrame && { node: videoFrame });
}
function canReframeVideoSnapshot(root, videoFrame, allowStaticRoot = false) {
	return hasStableRasterGeometry(root, true, true, false, {
		node: videoFrame,
		rounded: true
	}, allowStaticRoot);
}
function stillPng(encoded, color) {
	const bytes = atob(encoded);
	if (!bytes.startsWith("PNG\r\n\n")) return;
	if (color && (bytes.slice(12, 16) !== "IHDR" || bytes.charCodeAt(24) !== 8 || !(color === "opaque" ? [2] : [4, 6]).includes(bytes.charCodeAt(25)))) return;
	let dataSeen = false;
	for (let offset = 8; offset + 12 <= bytes.length;) {
		const size = pngInteger(bytes, offset);
		const type = bytes.slice(offset + 4, offset + 8);
		offset += 12 + size;
		if (offset > bytes.length || type === "acTL" || color === "alpha" && [
			"iCCP",
			"cICP",
			"gAMA",
			"cHRM"
		].includes(type) || color === "opaque" && ["tRNS", "eXIf"].includes(type)) return;
		if (type === "IDAT") {
			if (color !== "opaque") return bytes;
			dataSeen = true;
		}
		if (color === "opaque" && type === "IEND") return dataSeen ? bytes : void 0;
	}
}
function pngInteger(bytes, offset) {
	return bytes.charCodeAt(offset) * 16777216 + bytes.charCodeAt(offset + 1) * 65536 + bytes.charCodeAt(offset + 2) * 256 + bytes.charCodeAt(offset + 3);
}
function staticPngSize(source, opaque = false) {
	if (!source.startsWith("data:image/png;base64,")) return void 0;
	try {
		const bytes = stillPng(source.slice(22), opaque ? "opaque" : void 0);
		if (!bytes || bytes.slice(12, 16) !== "IHDR") return void 0;
		return {
			width: pngInteger(bytes, 16),
			height: pngInteger(bytes, 20)
		};
	} catch (_a) {
		return;
	}
}
function isStillBitmap(source) {
	const mime = /^data:image\/(png|jpeg);base64,/i.exec(source);
	if (!mime) return false;
	const encoded = source.slice(mime[0].length);
	try {
		if (mime[1].toLowerCase() === "jpeg") return atob(encoded.slice(0, 4)) === "ÿØÿ";
		return !!stillPng(encoded);
	} catch (_a) {}
	return false;
}
function numericObjectOffset(value, free, ratio) {
	const position = parseFloat(value);
	return value.endsWith("%") ? position / 100 * free : position * ratio;
}
function canReadbackPictureBitmap(image, srcset, width, height, ratio, natural, positionStep = 1) {
	const { style } = image;
	const source = /^data:image\/png;base64,([A-Za-z0-9+/=]+) ([\d.eE+-]+)x$/.exec(srcset);
	const position = style.objectPosition.trim().split(/\s+/);
	if (!source || Number(source[2]) !== ratio || image.hasAttribute("src") || image.getAttribute("srcset") || image.childNodes.length || style.position !== "static" || !["none", "scale-down"].includes(style.objectFit) || position.length !== 2 || !initial$3(style.getPropertyValue("object-view-box"), "none") || !initial$3(style.imageRendering, "auto") || !initial$3(style.outlineStyle, "none") || !hasStableRasterGeometry(image, true, false, false)) return false;
	const png = stillPng(source[1], "alpha");
	if (!png) return false;
	const box = [width * ratio, height * ratio];
	const size = [pngInteger(png, 16), pngInteger(png, 20)];
	if (size[0] !== natural.width || size[1] !== natural.height) return false;
	return position.every((value, axis) => {
		const free = box[axis] - size[axis];
		if (size[axis] <= 0 || free < 0) return false;
		if (!/^(\d+(?:\.\d+)?)(%|px)$/.test(value)) return false;
		const offset = numericObjectOffset(value, free, ratio);
		return Number.isInteger(offset / positionStep) && offset <= free;
	});
}
function denseAutoImage(root, image, ratio, sourcePosition) {
	const srcset = image.getAttribute("srcset");
	if (!srcset) return;
	const png = /^(data:image\/png;base64,[A-Za-z0-9+/=]+) ([\d.eE+-]+)x$/.exec(srcset);
	const density = Number(png === null || png === void 0 ? void 0 : png[2]);
	const { style } = image;
	if (!png || !(density > 0 && Number.isFinite(density)) || root.localName !== "div" || root.childNodes.length !== 1 || image.localName !== "img" || image.namespaceURI !== "http://www.w3.org/1999/xhtml" || image.hasAttribute("src") || image.hasAttribute("hidden") || image.hasAttribute("popover") || image.childNodes.length || style.display !== "block" || style.position !== "static" || style.objectFit !== "none" || !/^-?\d+(?:\.\d+)?(?:px|%) -?\d+(?:\.\d+)?(?:px|%)$/.test(style.objectPosition) || !initial$3(style.getPropertyValue("object-view-box"), "none") || !initial$3(style.imageRendering, "auto") || !initial$3(style.outlineStyle, "none") || !initial$3(root.style.outlineStyle, "none") || !initial$3(root.style.backgroundImage, "none") || !initial$3(style.backgroundImage, "none") || !hasStableRasterGeometry(root, true, true, false, {
		node: image,
		sizeContainment: true
	}, true)) return void 0;
	const size = staticPngSize(png[1], true);
	if (!size) return void 0;
	const width = size.width / density;
	const height = size.height / density;
	const downsample = density > ratio;
	let rasterPosition;
	if (downsample) {
		const position = style.objectPosition.split(" ");
		const precision = (sourcePosition === null || sourcePosition === void 0 ? void 0 : sourcePosition.serialized) === style.objectPosition ? sourcePosition.values : void 0;
		const box = [style.width, style.height];
		const layoutWidth = Math.round(width * 64);
		const layoutHeight = size.height * layoutWidth / size.width;
		const exactLayoutSize = density === size.width * 64 / layoutWidth && Number.isInteger(layoutHeight);
		const extents = exactLayoutSize ? [layoutWidth / 64, layoutHeight / 64] : [width, height];
		let resolvedPosition = false;
		if (!extents.every((extent, axis) => {
			if (!pixels$3.test(box[axis])) return false;
			const limit = parseFloat(box[axis]);
			const value = position[axis];
			const free = limit - extent;
			let offset = numericObjectOffset(value, free, 1);
			const exactClip = exactLayoutSize && Number.isInteger(limit * 64);
			const percentage = value.endsWith("%");
			const serialized = parseFloat(value);
			let resolve = !Number.isInteger(offset * ratio);
			if (resolve && (!exactClip || !Number.isInteger((percentage ? serialized / 100 : offset) * 64))) return false;
			const precise = exactClip ? precision === null || precision === void 0 ? void 0 : precision[axis] : void 0;
			if (precise !== void 0 && precise !== Math.fround(serialized)) {
				const sourceOffset = percentage ? Math.fround(Math.fround(precise * free) / 100) : precise;
				if (Math.trunc(sourceOffset * 64) !== Math.trunc(offset * 64)) {
					offset = sourceOffset;
					resolve = true;
				}
			}
			if (resolve) {
				offset = Math.trunc(offset * 64) / 64;
				position[axis] = `${offset}px`;
				resolvedPosition = true;
			}
			const edge = offset + extent;
			return Number.isFinite(limit) && limit > 0 && offset < limit && edge > 0 && (offset >= 0 && edge <= limit || Number.isInteger(limit * ratio) || exactClip);
		})) return void 0;
		if (resolvedPosition) rasterPosition = position.join(" ");
	}
	const deviceWidth = Math.ceil(width * ratio);
	const deviceHeight = Math.ceil(height * ratio);
	if (deviceWidth > 0 && deviceHeight > 0 && deviceWidth <= 2048 && deviceHeight <= 2048 && deviceWidth * deviceHeight <= 1048576) return {
		srcset,
		downsample,
		rasterPosition
	};
}
function canScaleEmbeddedImage(root) {
	const style = root.style;
	const position = style.objectPosition.trim().split(/\s+/);
	return root.localName === "img" && !root.childNodes.length && !root.getAttribute("srcset") && style.position === "static" && style.objectFit === "contain" && position.length === 2 && position.every((part) => /^-?\d+(?:\.\d+)?(?:%|px)$/.test(part)) && initial$3(style.getPropertyValue("object-view-box"), "none") && initial$3(style.imageRendering, "auto") && initial$3(style.outlineStyle, "none") && hasStableRasterGeometry(root, true, false, false) && isStillBitmap(root.getAttribute("src") || "");
}
function hasRoundedSolidFills(root) {
	if (root.childNodes.length !== root.children.length || root.children.length > 127) return false;
	const fills = Array.from(root.children);
	return fills.every((node) => {
		const style = node.style;
		const color = /^rgba?\([\d.,\s]+\)$/.test(style.backgroundColor);
		return node.localName === "div" && !node.childNodes.length && style.position === "absolute" && initial$3(style.backgroundImage, "none") && color && !/^rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(style.backgroundColor);
	}) && fills.some(({ style }) => [
		style.borderTopLeftRadius,
		style.borderTopRightRadius,
		style.borderBottomRightRadius,
		style.borderBottomLeftRadius
	].some((radius) => radiusPixels.test(radius) && radius.trim().split(/\s+/).every((value) => parseFloat(value) > 0))) && hasStableRasterGeometry(root, true, true, false);
}
// node_modules/html-to-image/es/picture-layer-readback.js
var html$3 = "http://www.w3.org/1999/xhtml";
var zero$2 = (value) => !value || /^(?:0(?:px|%)?\s*)+$/.test(value);
var initial$2 = (value, expected) => !value || value === expected;
var backgroundLayersMatch = (value, matches) => splitCssList(value).every(matches);
var pixel = (value) => /^-?\d+(?:\.\d+)?px$/.test(value) ? parseFloat(value) : NaN;
var transparent = (value) => [
	"",
	"transparent",
	"rgba(0, 0, 0, 0)"
].includes(value);
var opaqueSRGB = /^rgb\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*\)$/;
var translucentSRGB = /^rgba\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*0\.\d+\s*\)$/;
var visibleGroupOpacity = /^(?:1|0\.\d*[1-9]\d*)$/;
var basicBackdropClip = /^(?:border-box\s+)?(inset|circle|ellipse|polygon)\(([^()]+)\)(?:\s+border-box)?$/;
var containsPaint = (style) => /(?:^|\s)(?:paint|content|strict)(?:\s|$)/.test(style.contain);
function htmlChildren(node) {
	if (Array.from(node.childNodes).some((child) => child.nodeType !== Node.ELEMENT_NODE && child.nodeType !== Node.COMMENT_NODE && !(child.nodeType === Node.TEXT_NODE && /^[\t\n\f\r ]*$/.test(child.textContent || "")))) return;
	const children = Array.from(node.children);
	return children.every((element) => element.namespaceURI === html$3) ? children : void 0;
}
function isLocalRadialGradient(layer) {
	const gradient = /^radial-gradient\((.+)\)$/i.exec(layer);
	if (!gradient) return false;
	return gradient[1].replace(/rgba?\([\d.,%/+\s-]+\)/gi, "").split(/[\s,]+/).every((token) => !token || /^(?:ellipse|circle|at|center|left|right|top|bottom|closest-side|closest-corner|farthest-side|farthest-corner|transparent)$/i.test(token) || /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:%|px)?$/.test(token));
}
function stableRadialBackdrop(style) {
	const value = (name) => style.getPropertyValue(name);
	const positions = [
		"background-position",
		"background-position-x",
		"background-position-y"
	];
	const repeatedLayers = splitCssList(value("background-repeat"));
	const noRepeat = ["no-repeat", "no-repeat no-repeat"];
	const repeatModes = [
		"",
		"repeat",
		"repeat repeat",
		...noRepeat
	];
	const hasNonRepeatingLayer = repeatedLayers.some((layer) => noRepeat.includes(layer));
	return splitCssList(style.backgroundImage).every(isLocalRadialGradient) && backgroundLayersMatch(value("background-attachment"), (layer) => initial$2(layer, "scroll")) && backgroundLayersMatch(value("background-blend-mode"), (layer) => initial$2(layer, "normal")) && backgroundLayersMatch(value("background-origin"), (layer) => initial$2(layer, "padding-box")) && repeatedLayers.every((layer) => repeatModes.includes(layer)) && backgroundLayersMatch(value("background-size"), (layer) => [
		"",
		"auto",
		"auto auto"
	].includes(layer)) && positions.every((property) => backgroundLayersMatch(value(property), (layer) => layer.trim().split(/\s+/).every((axis) => zero$2(axis) || /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%)$/.test(axis) && (!hasNonRepeatingLayer || axis.endsWith("%")))));
}
function stableBox(style, opacity = "1", clipPath = "none", allowRadialGradient = false) {
	const value = (name) => style.getPropertyValue(name);
	return ["block", "flow-root"].includes(style.display) && !value("all") && initial$2(style.visibility, "visible") && initial$2(style.opacity, opacity) && initial$2(style.direction, "ltr") && initial$2(style.writingMode, "horizontal-tb") && initial$2(value("float"), "none") && initial$2(value("clear"), "none") && initial$2(value("column-count"), "auto") && initial$2(value("column-width"), "auto") && initial$2(value("transform-style"), "flat") && initial$2(value("will-change"), "auto") && [
		"",
		"auto",
		"none"
	].includes(value("appearance")) && [
		"",
		"normal",
		"none"
	].includes(value("content")) && initial$2(value("animation-name"), "none") && initial$2(value("content-visibility"), "visible") && initial$2(value("mix-blend-mode"), "normal") && [
		"",
		"auto",
		"normal"
	].includes(value("position-anchor")) && initial$2(value("position-area"), "none") && initial$2(value("position-try"), "none") && initial$2(value("position-visibility"), "anchors-visible") && ["background-clip", "-webkit-background-clip"].every((property) => backgroundLayersMatch(value(property), (layer) => initial$2(layer, "border-box"))) && [
		"",
		"0px",
		"content-box"
	].includes(value("overflow-clip-margin")) && ["overflow-x", "overflow-y"].every((property) => [
		"",
		"visible",
		"hidden",
		"clip"
	].includes(value(property))) && initial$2(value("outline-style"), "none") && initial$2(value("clip"), "auto") && initial$2(value("clip-path"), clipPath) && initial$2(value("-webkit-clip-path"), clipPath) && [
		"",
		"normal",
		"1"
	].includes(value("zoom")) && (initial$2(value("background-image"), "none") || allowRadialGradient && stableRadialBackdrop(style)) && [
		"filter",
		"backdrop-filter",
		"box-shadow",
		"border-image-source",
		"mask-image",
		"mask-border-source",
		"-webkit-mask-box-image-source",
		"-webkit-box-reflect",
		"transform",
		"translate",
		"scale",
		"rotate",
		"perspective",
		"offset-path"
	].every((property) => initial$2(value(property), "none")) && ["mask-border", "-webkit-mask-box-image"].every((property) => {
		const mask = value(property);
		return !mask || /^none(?:\s|$)/.test(mask);
	}) && [
		"min-width",
		"min-height",
		"min-inline-size",
		"min-block-size"
	].every((property) => [
		"",
		"auto",
		"0px"
	].includes(value(property))) && [
		"max-width",
		"max-height",
		"max-inline-size",
		"max-block-size"
	].every((property) => initial$2(value(property), "none")) && [
		"top",
		"right",
		"bottom",
		"left",
		"inline-start",
		"inline-end",
		"block-start",
		"block-end"
	].every((side) => [
		"margin-" + side,
		"padding-" + side,
		"border-" + side + "-width"
	].every((property) => zero$2(value(property)))) && Array.from(style).every((property) => !property.includes("radius") || zero$2(value(property)));
}
function positionedBox(style, ratio, { opacity = "1", clipPath = "none", allowFractionalOrigin = false, allowRadialGradient = false } = {}) {
	const x = pixel(style.left) * ratio;
	const y = pixel(style.top) * ratio;
	const width = pixel(style.width) * ratio;
	const height = pixel(style.height) * ratio;
	const origin = [x, y];
	const value = (name) => style.getPropertyValue(name);
	if (style.position !== "absolute" || !stableBox(style, opacity, clipPath, allowRadialGradient) || ![width, height].every(Number.isInteger) || !origin.every(Number.isInteger) && (!allowFractionalOrigin || !origin.every((offset) => Math.abs(offset - Math.round(offset / ratio) * ratio) < .5)) || x < 0 || y < 0 || width <= 0 || height <= 0 || !initial$2(value("inset-inline-start"), style.left) || !initial$2(value("inset-block-start"), style.top) || !initial$2(value("inline-size"), style.width) || !initial$2(value("block-size"), style.height)) return;
	return {
		x,
		y,
		width,
		height
	};
}
function opaqueBackdropBox(bounds, clipPath, ratio) {
	if (clipPath === "none") return bounds;
	const match = basicBackdropClip.exec(clipPath);
	if (!match || match[1] !== "inset") return;
	const values = match[2].trim().split(/\s+/);
	if (values.length > 4) return;
	const [top, right = top, bottom = top, left = right] = values;
	const inset = (value, extent) => {
		const distance = /^-?\d+(?:\.\d+)?%$/.test(value) ? parseFloat(value) / 100 * extent : pixel(value) * ratio;
		return Math.max(0, Math.ceil(distance));
	};
	const x = inset(left, bounds.width);
	const y = inset(top, bounds.height);
	const width = bounds.width - x - inset(right, bounds.width);
	const height = bounds.height - y - inset(bottom, bounds.height);
	if (width > 0 && height > 0) return {
		x: bounds.x + x,
		y: bounds.y + y,
		width,
		height
	};
}
function intersectBoxes(one, other) {
	const x = Math.max(one.x, other.x);
	const y = Math.max(one.y, other.y);
	const width = Math.min(one.x + one.width, other.x + other.width) - x;
	const height = Math.min(one.y + one.height, other.y + other.height) - y;
	if (width > 0 && height > 0) return {
		x,
		y,
		width,
		height
	};
}
function layerShape(root, styles, width, height, ratio) {
	const rootStyle = styles(root);
	if (root.localName !== "div" || rootStyle.position !== "relative" || !stableBox(rootStyle) || pixel(rootStyle.width) !== width || pixel(rootStyle.height) !== height || !initial$2(rootStyle.getPropertyValue("inline-size"), rootStyle.width) || !initial$2(rootStyle.getPropertyValue("block-size"), rootStyle.height) || [
		"left",
		"right",
		"top",
		"bottom",
		"inset-inline-start",
		"inset-inline-end",
		"inset-block-start",
		"inset-block-end"
	].some((property) => ![
		"",
		"auto",
		"0px"
	].includes(rootStyle.getPropertyValue(property))) || root.querySelector("dialog[open], [popover]")) return;
	const children = htmlChildren(root);
	if (!children || !children.length || children.length > 32) return;
	const layers = children.map(styles);
	if (layers.some((style) => style.position !== "absolute" || !/^-?\d+$/.test(style.zIndex))) return;
	const order = layers.map((style) => Number(style.zIndex));
	if (order.some((level) => level < -2147483648 || level > 2147483647)) return;
	const top = Math.max(...order);
	const index = order.indexOf(top);
	if (top <= 0 || index !== order.lastIndexOf(top)) return;
	const layer = children[index];
	const style = layers[index];
	const opacity = style.opacity || "1";
	if (!visibleGroupOpacity.test(opacity)) return;
	const box = positionedBox(style, ratio, {
		opacity,
		allowFractionalOrigin: true
	});
	const pictures = htmlChildren(layer);
	if (layer.localName !== "div" || !box || !containsPaint(style) || box.x + box.width > width * ratio || box.y + box.height > height * ratio || !(pictures === null || pictures === void 0 ? void 0 : pictures.length) || pictures.length > 32) return;
	const opaqueFill = opaqueSRGB.test(style.backgroundColor);
	if (!opaqueFill && !translucentSRGB.test(style.backgroundColor) && !transparent(style.backgroundColor)) return;
	const fractional = ![box.x, box.y].every(Number.isInteger);
	const x = Math.ceil(box.x);
	const y = Math.ceil(box.y);
	let backdrops = [];
	let readbackBox = {
		x,
		y,
		width: Math.floor(box.x + box.width) - x,
		height: Math.floor(box.y + box.height) - y
	};
	if (readbackBox.width <= 0 || readbackBox.height <= 0) return;
	if (!opaqueFill || opacity !== "1") {
		const readBackdrop = (behind, rootBacked) => {
			var _a;
			const background = layers[behind];
			const clipPath = background.getPropertyValue("clip-path") || "none";
			const color = background.backgroundColor;
			const alpha = background.opacity || "1";
			if (order[behind] < 0 || children[behind].localName !== "div" || ((_a = htmlChildren(children[behind])) === null || _a === void 0 ? void 0 : _a.length) !== 0 || !containsPaint(background) || !(opaqueSRGB.test(color) || rootBacked && (translucentSRGB.test(color) || transparent(color))) || (rootBacked ? !visibleGroupOpacity.test(alpha) || clipPath !== "none" && !basicBackdropClip.test(clipPath) : alpha !== "1")) return;
			const bounds = positionedBox(background, ratio, {
				opacity: alpha,
				clipPath,
				allowFractionalOrigin: fractional,
				allowRadialGradient: true
			});
			if (bounds) return {
				index: behind,
				bounds,
				clipPath
			};
		};
		const lower = order.flatMap((_, layer) => layer === index ? [] : [layer]);
		const rootBacked = !fractional && [width * ratio, height * ratio].every(Number.isInteger) && opaqueSRGB.test(rootStyle.backgroundColor) ? lower.map((layer) => readBackdrop(layer, true)) : void 0;
		if (rootBacked === null || rootBacked === void 0 ? void 0 : rootBacked.every((layer) => layer !== void 0)) {
			backdrops = rootBacked;
			readbackBox = {
				x: 0,
				y: 0,
				width: width * ratio,
				height: height * ratio
			};
		} else {
			const next = Math.max(...lower.map((layer) => order[layer]));
			if (next < 0) return;
			const behind = order.indexOf(next);
			if (behind !== order.lastIndexOf(next)) return;
			const backdrop = readBackdrop(behind, false);
			if (!backdrop) return;
			const { bounds, clipPath } = backdrop;
			if (fractional) {
				if (clipPath !== "none" || !sameBox(box, bounds)) return;
			} else {
				const covered = opaqueBackdropBox(bounds, clipPath, ratio);
				const overlap = covered && intersectBoxes(box, covered);
				if (!overlap) return;
				readbackBox = overlap;
			}
			backdrops = [backdrop];
		}
	}
	const positionStep = fractional ? ratio : 1;
	const images = pictures.map((picture) => {
		const children = htmlChildren(picture);
		const image = children === null || children === void 0 ? void 0 : children[children.length - 1];
		const sources = children === null || children === void 0 ? void 0 : children.slice(0, -1);
		const pictureStyle = styles(picture);
		const pictureBox = positionedBox(pictureStyle, ratio);
		if (picture.localName !== "picture" || !transparent(pictureStyle.backgroundColor) || !image || image.localName !== "img" || !(sources === null || sources === void 0 ? void 0 : sources.length) || sources.some((source) => source.localName !== "source" || source.childNodes.length || ![
			"",
			"none",
			"inline"
		].includes(styles(source).display) || !initial$2(styles(source).boxShadow, "none") || !initial$2(styles(source).filter, "none") || !initial$2(styles(source).outlineStyle, "none")) || !pictureBox || pictureBox.x % positionStep !== 0 || pictureBox.y % positionStep !== 0 || pictureBox.x + pictureBox.width > box.width || pictureBox.y + pictureBox.height > box.height) return;
		const imageStyle = styles(image);
		if (!stableBox(imageStyle) || !transparent(imageStyle.backgroundColor) || imageStyle.position !== "static" || pixel(imageStyle.width) * ratio !== pictureBox.width || pixel(imageStyle.height) * ratio !== pictureBox.height) return;
		return {
			image,
			sources,
			box: pictureBox
		};
	});
	if (!images.every((image) => image !== void 0)) return;
	return {
		index,
		backdrops,
		opacity,
		box,
		readbackBox,
		images,
		positionStep
	};
}
function sameBox(left, right) {
	return left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;
}
function deviceBox(bounds, origin, ratio) {
	return {
		x: (bounds.left - origin.left) * ratio,
		y: (bounds.top - origin.top) * ratio,
		width: bounds.width * ratio,
		height: bounds.height * ratio
	};
}
function observePictureLayer(root, rect, ratio) {
	const layout = layerShape(root, readDOMMethod(window, "getComputedStyle"), rect.width, rect.height, ratio);
	if (!layout) return;
	const layer = root.children[layout.index];
	const measured = readDOMMethod(layer, "getBoundingClientRect")();
	if (!sameBox(layout.box, deviceBox(measured, rect, ratio))) return;
	if (layout.backdrops.some(({ index, bounds }) => {
		const element = root.children[index];
		return !sameBox(bounds, deviceBox(readDOMMethod(element, "getBoundingClientRect")(), rect, ratio));
	})) return;
	const images = layout.images.map(({ image, sources, box }) => {
		if (!readDOMProperty(image, "complete") || sources.some((source) => Array.from(readDOMMethod(source, "getClientRects")()).some((bounds) => bounds.width !== 0 || bounds.height !== 0))) return;
		if (!sameBox(box, deviceBox(readDOMMethod(image, "getBoundingClientRect")(), measured, ratio))) return;
		return {
			box,
			bitmap: {
				width: readDOMProperty(image, "naturalWidth") * ratio,
				height: readDOMProperty(image, "naturalHeight") * ratio
			}
		};
	});
	if (!images.every((image) => image !== void 0)) return;
	return {
		index: layout.index,
		backdrops: layout.backdrops,
		opacity: layout.opacity,
		box: layout.box,
		readbackBox: layout.readbackBox,
		images
	};
}
function frozenPictureLayer(root, width, height, ratio, witness) {
	const layout = layerShape(root, (node) => node.style, width, height, ratio);
	if (!layout || layout.index !== witness.index || layout.backdrops.length !== witness.backdrops.length || layout.backdrops.some(({ index, bounds, clipPath }, position) => {
		const source = witness.backdrops[position];
		return index !== source.index || clipPath !== source.clipPath || !sameBox(bounds, source.bounds);
	}) || layout.opacity !== witness.opacity || !sameBox(layout.box, witness.box) || !sameBox(layout.readbackBox, witness.readbackBox) || layout.images.length !== witness.images.length) return;
	return layout.images.every(({ image, sources, box }, index) => {
		const original = witness.images[index];
		const active = sources.filter((source) => source.getAttribute("srcset"));
		return sameBox(box, original.box) && active.length === 1 && !active[0].hasAttribute("media") && canReadbackPictureBitmap(image, active[0].getAttribute("srcset"), box.width / ratio, box.height / ratio, ratio, original.bitmap, layout.positionStep);
	}) ? layout.readbackBox : void 0;
}
function replaceOpaquePictureLayer(target, image, { x, y, width, height }) {
	try {
		const crop = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(crop, "width", width);
		writeDOMProperty(crop, "height", height);
		const reader = readDOMMethod(crop, "getContext")("2d", {
			alpha: true,
			willReadFrequently: true
		});
		if (!reader) return;
		const { width: outputWidth, height: outputHeight } = target.canvas;
		reader.drawImage(image, -x, -y, outputWidth, outputHeight);
		const pixels = reader.getImageData(0, 0, width, height);
		for (let index = 3; index < pixels.data.length; index += 4) if (pixels.data[index] !== 255) return;
		target.putImageData(pixels, x, y);
	} catch (_a) {}
}
// node_modules/html-to-image/es/style-parent.js
/** Resolve platform metadata without HTML named-property lookups. */
function nodeProperty(node, key) {
	var _a;
	const get = (_a = Object.getOwnPropertyDescriptor(Node.prototype, key)) === null || _a === void 0 ? void 0 : _a.get;
	return get ? Reflect.apply(get, node, []) : void 0;
}
function elementProperty(node, key) {
	var _a;
	const get = (_a = Object.getOwnPropertyDescriptor(Element.prototype, key)) === null || _a === void 0 ? void 0 : _a.get;
	return get ? Reflect.apply(get, node, []) : void 0;
}
function nodeRoot(node) {
	var _a;
	const method = (_a = Object.getOwnPropertyDescriptor(Node.prototype, "getRootNode")) === null || _a === void 0 ? void 0 : _a.value;
	return typeof method === "function" ? Reflect.apply(method, node, []) : void 0;
}
function elementStyle(node) {
	var _a;
	const get = (_a = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "style")) === null || _a === void 0 ? void 0 : _a.get;
	return get ? Reflect.apply(get, node, []) : void 0;
}
/** The layout/style parent includes a slot and a real ShadowRoot host. */
function getStyleParent(node) {
	var _a;
	const slot = elementProperty(node, "assignedSlot");
	if (slot) return slot;
	const parent = nodeProperty(node, "parentElement");
	if (parent) return parent;
	const root = nodeRoot(node);
	if (!root || nodeProperty(root, "nodeType") !== Node.DOCUMENT_FRAGMENT_NODE) return null;
	const get = (_a = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, "host")) === null || _a === void 0 ? void 0 : _a.get;
	try {
		return get ? Reflect.apply(get, root, []) : null;
	} catch (_b) {
		return null;
	}
}
// node_modules/html-to-image/es/webkit-fractional-grid.js
var nativeRatioGetter = (() => {
	try {
		if (typeof window === "undefined" || typeof Window === "undefined") return;
		const descriptor = Object.getOwnPropertyDescriptor(Window.prototype, "devicePixelRatio") || Object.getOwnPropertyDescriptor(window, "devicePixelRatio");
		const getter = descriptor === null || descriptor === void 0 ? void 0 : descriptor.get;
		return getter && /\{\s*\[native code\]\s*\}/.test(Function.prototype.toString.call(getter)) ? getter : void 0;
	} catch (_a) {
		return;
	}
})();
/** Identify the tested Safari release for private raster workarounds. */
function supportedSafari272(userAgent, vendor) {
	try {
		const ua = userAgent !== null && userAgent !== void 0 ? userAgent : typeof navigator === "undefined" ? "" : navigator.userAgent;
		return (vendor !== null && vendor !== void 0 ? vendor : typeof navigator === "undefined" ? "" : navigator.vendor) === "Apple Computer, Inc." && /AppleWebKit\/605\.1\.15(?:\s|$)/.test(ua) && /Version\/27\.2(?:\s|$)/.test(ua) && /Safari\/\d+(?:\.\d+)*(?:\s|$)/.test(ua) && !/Chrome|Chromium|CriOS|Firefox|FxiOS|Edg|OPR|Opera|Android|SamsungBrowser/i.test(ua);
	} catch (_a) {
		return false;
	}
}
/** Read and release the source realm synchronously; retain only its number. */
function sourceWebKitRatio(node) {
	var _a;
	try {
		if (!supportedSafari272()) return 0;
		const owner = nodeProperty(node, "ownerDocument");
		const getter = (_a = Object.getOwnPropertyDescriptor(Document.prototype, "defaultView")) === null || _a === void 0 ? void 0 : _a.get;
		const view = owner && getter ? Reflect.apply(getter, owner, []) : null;
		const value = view && nativeRatioGetter ? Reflect.apply(nativeRatioGetter, view, []) : 0;
		return value === 1 || value === 2 || value === 3 ? value : 0;
	} catch (_b) {
		return 0;
	}
}
function hasLocalTransform(value) {
	return [
		"transform",
		"translate",
		"scale",
		"rotate",
		"perspective",
		"offset-path"
	].some((name) => !["", "none"].includes(value(name))) || ![
		"",
		"1",
		"normal"
	].includes(value("zoom"));
}
function hasUniformSvgViewportScale(value, geometry, ratio) {
	const width = value("width");
	const height = value("height");
	const scale = Number(value("scale"));
	return Number.isFinite(scale) && scale > 1 && ["0px 0px", "0px 0px 0px"].includes(value("transform-origin")) && !hasLocalTransform((name) => name === "scale" ? "none" : value(name)) && value("display") === "block" && value("position") === "absolute" && value("overflow-x") === "hidden" && value("overflow-y") === "hidden" && width.endsWith("px") && height.endsWith("px") && parseFloat(width) * scale === geometry[2] && parseFloat(height) * scale === geometry[3] && geometry.every((axis) => Number.isInteger(axis * ratio * 2));
}
function hasUntransformedAncestors(node, picture) {
	const getStyle = readDOMMethod(window, "getComputedStyle");
	const scrollingRoot = document.scrollingElement;
	let ancestor = node;
	while (ancestor) {
		const value = readDOMMethod(getStyle(ancestor), "getPropertyValue");
		const viewportOverflow = ancestor === scrollingRoot && ancestor === document.documentElement;
		if (elementProperty(ancestor, "assignedSlot") || elementProperty(ancestor, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || hasLocalTransform(value) || picture && (!["", "1"].includes(value("opacity")) || !["", "normal"].includes(value("mix-blend-mode")) || !["", "auto"].includes(value("clip")) || [
			"filter",
			"backdrop-filter",
			"clip-path",
			"mask-image",
			"mask-border-source"
		].some((property) => !["", "none"].includes(value(property)))) || ["overflow-x", "overflow-y"].some((name) => {
			const overflow = value(name);
			return overflow !== "visible" && !(viewportOverflow && ["auto", "scroll"].includes(overflow));
		})) return false;
		ancestor = nodeProperty(ancestor, "parentElement");
	}
	return true;
}
/** Measure a paint-only SVG row on the source's device grid. */
function sourceWebKitSVGShapeGrid(root, width, height, ratio) {
	if (ratio !== 2 && ratio !== 3 || readDOMProperty(root, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || readDOMProperty(root, "localName") !== "div" || nodeRoot(root) !== document || window !== window.top) return void 0;
	const touchCallout = CSS.supports("-webkit-touch-callout", "none");
	const desktop = ratio === 2 && navigator.platform.startsWith("Mac") && !touchCallout;
	const iPhone = ratio === 3 && navigator.platform === "iPhone" && touchCallout;
	if (!desktop && !iPhone) return void 0;
	try {
		const children = Array.from(readDOMProperty(root, "children"));
		if (!children.length || children.length > 64 || children.some((element) => readDOMProperty(element, "namespaceURI") !== "http://www.w3.org/2000/svg" || readDOMProperty(element, "localName") !== "svg" || readDOMMethod(element, "querySelector")("text,foreignObject")) || Array.from(readDOMProperty(root, "childNodes")).some((node) => {
			var _a;
			return readDOMProperty(node, "nodeType") === Node.TEXT_NODE && ((_a = readDOMProperty(node, "textContent")) === null || _a === void 0 ? void 0 : _a.trim());
		})) return void 0;
		const viewport = window.visualViewport;
		if (!viewport || viewport.scale !== 1 || viewport.offsetLeft !== 0 || viewport.offsetTop !== 0 || !hasUntransformedAncestors(root, true)) return void 0;
		const bounds = readDOMMethod(root, "getBoundingClientRect")();
		const { left, top } = bounds;
		const x = left * ratio % 1;
		const y = top * ratio % 1;
		const fractional = x !== 0 || y !== 0;
		const onLayoutGrid = (offset) => Number.isInteger(offset * 64);
		const canUsePrivateViewport = desktop && [width, height].every(Number.isInteger) && [left, top].every(onLayoutGrid);
		if (fractional && !canUsePrivateViewport) return void 0;
		const onGrid = (offset) => Number.isInteger(offset * ratio);
		let childrenNeedPrivateViewport = false;
		if (!(bounds.width === width && bounds.height === height && bounds.left >= 0 && bounds.top >= 0 && bounds.right <= viewport.width && bounds.bottom <= viewport.height && [bounds.width, bounds.height].every(onGrid) && children.every((element) => {
			const rect = readDOMMethod(element, "getBoundingClientRect")();
			const svg = element;
			const matrix = readDOMMethod(svg, "getScreenCTM")();
			if (!matrix || !(matrix.a > 0 && matrix.d > 0) || matrix.b !== 0 || matrix.c !== 0) return false;
			const geometry = [
				rect.left - left,
				rect.top - top,
				rect.width,
				rect.height
			];
			const aligned = geometry.every(onGrid);
			const scaled = matrix.a !== 1 || matrix.d !== 1;
			const needsViewBox = scaled || !onGrid(matrix.e - rect.left) || !onGrid(matrix.f - rect.top);
			if (needsViewBox) {
				if (!canUsePrivateViewport) return false;
				const viewBox = readDOMProperty(readDOMProperty(svg, "viewBox"), "baseVal");
				if (!(viewBox.width > 0 && viewBox.height > 0) || ![
					viewBox.x,
					viewBox.y,
					viewBox.width,
					viewBox.height
				].every(onLayoutGrid)) return false;
				const widthScale = rect.width / viewBox.width;
				const heightScale = rect.height / viewBox.height;
				let scaleX = widthScale;
				let scaleY = heightScale;
				let offsetX = 0;
				let offsetY = 0;
				if (widthScale !== heightScale) {
					const aspect = readDOMProperty(readDOMProperty(svg, "preserveAspectRatio"), "baseVal");
					const align = readDOMProperty(aspect, "align");
					const mode = readDOMProperty(aspect, "meetOrSlice");
					const { SVG_MEETORSLICE_MEET, SVG_MEETORSLICE_SLICE } = SVGPreserveAspectRatio;
					if (align >= SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMINYMIN && align <= SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMAXYMAX && (mode === SVG_MEETORSLICE_MEET || mode === SVG_MEETORSLICE_SLICE)) {
						const scale = mode === SVG_MEETORSLICE_MEET ? Math.min(widthScale, heightScale) : Math.max(widthScale, heightScale);
						scaleX = scale;
						scaleY = scale;
						const alignment = align - SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMINYMIN;
						if (scale !== widthScale) offsetX = (rect.width / scale - viewBox.width) * (alignment % 3) / 2;
						if (scale !== heightScale) offsetY = (rect.height / scale - viewBox.height) * Math.floor(alignment / 3) / 2;
					}
				}
				if (matrix.a !== scaleX || matrix.d !== scaleY || matrix.e !== rect.left + (offsetX - viewBox.x) * scaleX || matrix.f !== rect.top + (offsetY - viewBox.y) * scaleY) return false;
				if (scaled || scaleX !== widthScale || scaleY !== heightScale) {
					const value = readDOMMethod(readDOMMethod(window, "getComputedStyle")(svg), "getPropertyValue");
					if (readDOMMethod(svg, "hasAttribute")("transform") || hasLocalTransform(value) && (fractional || !hasUniformSvgViewportScale(value, geometry, ratio))) return false;
				}
			}
			childrenNeedPrivateViewport || (childrenNeedPrivateViewport = !aligned || needsViewBox);
			return rect.left >= bounds.left && rect.top >= bounds.top && rect.right <= bounds.right && rect.bottom <= bounds.bottom && (aligned || canUsePrivateViewport && geometry.every(onLayoutGrid));
		}))) return void 0;
		return childrenNeedPrivateViewport ? {
			x,
			y,
			svgShapeViewport: true
		} : {
			x,
			y
		};
	} catch (_a) {
		return;
	}
}
function alignedPictureBitmapSize(picture, rect, ratio) {
	const bitmap = elementProperty(picture, "lastElementChild");
	if (!bitmap || elementProperty(bitmap, "localName") !== "img" || !readDOMProperty(bitmap, "complete") || Array.from(readDOMProperty(picture, "children")).some((child) => elementProperty(child, "localName") === "source" && Array.from(readDOMMethod(child, "getClientRects")()).some((bounds) => bounds.width !== 0 || bounds.height !== 0))) return;
	const bitmapRect = readDOMMethod(bitmap, "getBoundingClientRect")();
	if (bitmapRect.left !== rect.left || bitmapRect.top !== rect.top || bitmapRect.width !== rect.width || bitmapRect.height !== rect.height) return;
	if (!hasUntransformedAncestors(picture, true)) return;
	return {
		width: readDOMProperty(bitmap, "naturalWidth") * ratio,
		height: readDOMProperty(bitmap, "naturalHeight") * ratio
	};
}
function webKitAutoObjectPosition(image) {
	try {
		const style = readDOMMethod(window, "getComputedStyle")(image);
		if (readDOMProperty(style, "objectFit") !== "none") return;
		const serialized = readDOMProperty(style, "objectPosition");
		const parts = serialized.split(" ");
		if (parts.length !== 2 || !parts.every((part) => /^-?\d+(?:\.\d+)?(?:px|%)$/.test(part))) return;
		const list = readDOMMethod(style, "getPropertyCSSValue")("object-position");
		if (!list || readDOMProperty(list, "length") !== 2) return;
		const item = readDOMMethod(list, "item");
		const readAxis = (index) => {
			const primitive = item(index);
			const unit = parts[index].endsWith("%") ? 2 : 5;
			if (!primitive || readDOMProperty(primitive, "primitiveType") !== unit) return;
			const value = readDOMMethod(primitive, "getFloatValue")(unit);
			return Number.isFinite(value) ? value : void 0;
		};
		const x = readAxis(0);
		const y = readAxis(1);
		if (x !== void 0 && y !== void 0) return {
			serialized,
			values: [x, y]
		};
	} catch (_a) {}
}
/** Capture the device-pixel origin of a fully visible, untransformed bitmap. */
function sourceWebKitImagePhase(image, width, height, ratio, observeAutoPosition = true) {
	try {
		const name = elementProperty(image, "localName");
		const picture = name === "picture";
		const child = ratio === 2 && name === "div" && readDOMProperty(image, "childElementCount") === 1 ? readDOMProperty(image, "firstElementChild") : void 0;
		const autoImage = child && elementProperty(child, "localName") === "img" && readDOMProperty(child, "complete") && readDOMProperty(child, "loading") === "lazy" && /^\s*auto(?:\s*,|\s*$)/i.test(readDOMProperty(child, "sizes"));
		const layer = ratio === 2 && name === "div" && readDOMMethod(image, "querySelector")(":scope > div > picture");
		if (ratio !== 2 && ratio !== 3 || ![width, height].every((size) => size > 0 && Number.isInteger(size)) || name !== "img" && !picture && !layer && !autoImage || !navigator.platform.startsWith("Mac") || CSS.supports("-webkit-touch-callout", "none") || nodeRoot(image) !== document || window !== window.top || ![window.scrollX, window.scrollY].every((offset) => Number.isInteger(offset * ratio))) return;
		const viewport = window.visualViewport;
		if (!viewport || viewport.scale !== 1 || viewport.offsetLeft !== 0 || viewport.offsetTop !== 0) return;
		const rect = Reflect.apply(readDOMProperty(Element.prototype, "getBoundingClientRect"), image, []);
		if (rect.width !== width || rect.height !== height || rect.left < 0 || rect.top < 0 || rect.right > viewport.width || rect.bottom > viewport.height || ![rect.left, rect.top].every((coordinate) => Number.isInteger(coordinate * 64))) return;
		const x = rect.left * ratio % 1;
		const y = rect.top * ratio % 1;
		const aligned = x === 0 && y === 0;
		if (picture || layer || autoImage ? !aligned : aligned) return;
		if (autoImage && child) {
			const childRect = readDOMMethod(child, "getBoundingClientRect")();
			if (childRect.left === rect.left && childRect.top === rect.top && childRect.right <= rect.right && childRect.bottom <= rect.bottom && hasUntransformedAncestors(image, true)) {
				const autoObjectPosition = observeAutoPosition && supportedSafari272() ? webKitAutoObjectPosition(child) : void 0;
				return Object.assign({
					x,
					y,
					alignedAutoImage: true
				}, autoObjectPosition ? { autoObjectPosition } : {});
			}
			return;
		}
		if (layer) {
			if (document.fullscreenElement || !hasUntransformedAncestors(image, true)) return;
			const pictureLayer = observePictureLayer(image, rect, ratio);
			return pictureLayer && {
				x,
				y,
				pictureLayer
			};
		}
		if (!picture) return hasUntransformedAncestors(image, false) ? {
			x,
			y
		} : void 0;
		const alignedPicture = alignedPictureBitmapSize(image, rect, ratio);
		return alignedPicture && {
			x,
			y,
			alignedPicture
		};
	} catch (_a) {}
}
var outcomes = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
function probeSource(ratio, dense) {
	const edge = dense ? 4 * ratio : 4;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${edge}" height="${edge}" viewBox="0 0 ${edge} ${edge}" data-hti-grid-probe="${dense ? "candidate" : "baseline"}"><foreignObject width="${edge}" height="${edge}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:4px;height:4px;margin:0;padding:0;border:0;background:white;zoom:${dense ? ratio : 1}"><div style="position:absolute;left:.5px;top:.5px;width:1px;height:1px;background:blue"></div></div></foreignObject></svg>`;
}
function probePixels(ratio, dense) {
	return new Promise((resolve) => {
		const image = new Image();
		const canvas = document.createElement("canvas");
		const edge = 4 * ratio;
		canvas.width = canvas.height = edge;
		let settled = false;
		const finish = (value) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			image.onload = image.onerror = null;
			try {
				image.removeAttribute("src");
				canvas.width = canvas.height = 0;
			} catch (_a) {}
			resolve(value);
		};
		const timer = setTimeout(() => finish(), 1e3);
		image.crossOrigin = "anonymous";
		image.decoding = "sync";
		image.onerror = () => finish();
		image.onload = () => {
			Promise.resolve().then(() => image.decode()).then(() => {
				if (settled) return;
				try {
					const context = canvas.getContext("2d", {
						alpha: false,
						willReadFrequently: true
					});
					if (!context || image.naturalWidth !== (dense ? edge : 4) || image.naturalHeight !== (dense ? edge : 4)) return finish();
					context.drawImage(image, 0, 0, edge, edge);
					finish(context.getImageData(0, 0, edge, edge).data);
				} catch (_a) {
					finish();
				}
			}, () => finish());
		};
		try {
			image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(probeSource(ratio, dense));
		} catch (_a) {
			finish();
		}
	});
}
function matchesNativeGrid(data, ratio) {
	const start = ratio === 2 ? 1 : 2;
	const edge = 4 * ratio;
	if (data.length !== edge * edge * 4) return false;
	for (let y = 0; y < edge; y += 1) for (let x = 0; x < edge; x += 1) {
		const blue = x >= start && x < start + ratio && y >= start && y < start + ratio;
		const i = 4 * (y * edge + x);
		if (data[i] !== (blue ? 0 : 255) || data[i + 1] !== (blue ? 0 : 255) || data[i + 2] !== 255 || data[i + 3] !== 255) return false;
	}
	return true;
}
/** Probe only the already-routed Safari path, independent of source images. */
function useWebKitGrid(ratio) {
	if (!supportedSafari272() || ratio !== 2 && ratio !== 3) return Promise.resolve(false);
	if (outcomes.has(ratio)) return Promise.resolve(outcomes.get(ratio));
	const active = pending.get(ratio);
	if (active) return active;
	const result = (async () => {
		const baseline = await probePixels(ratio, false);
		if (!baseline) return void 0;
		if (matchesNativeGrid(baseline, ratio)) return false;
		const candidate = await probePixels(ratio, true);
		return candidate ? matchesNativeGrid(candidate, ratio) : void 0;
	})().catch(() => void 0).then((value) => {
		if (value !== void 0) outcomes.set(ratio, value);
		return value;
	}).finally(() => pending.delete(ratio));
	pending.set(ratio, result);
	return result;
}
// node_modules/html-to-image/es/svg-external-use-paint.js
var namespace = "http://www.w3.org/2000/svg";
async function detectCrossFileSVGUse(document, check) {
	const view = readDOMProperty(document, "defaultView");
	if (!view || readDOMProperty(view, "innerWidth") < 80 || readDOMProperty(view, "innerHeight") < 12) return void 0;
	const svgBlob = (children) => URL.createObjectURL(new Blob([`<svg xmlns="${namespace}">${children}</svg>`], { type: "image/svg+xml" }));
	const leaf = "<g id=\"leaf\"><rect width=\"5\" height=\"12\" fill=\"green\"/></g>";
	const inner = svgBlob(leaf);
	const marker = (name, href) => `<g id="${name}"><rect width="2" height="12" fill="green"/><use x="11" href="${href}"/></g>`;
	const outer = svgBlob(leaf + marker("cross", inner + "#leaf") + marker("same", "#leaf") + marker("missing", inner + "#missing"));
	const root = readDOMMethod(document, "createElementNS")(namespace, "svg");
	try {
		readDOMMethod(root, "setAttribute")("style", "position:absolute;left:0;top:0;width:80px;height:12px");
		const slots = [
			outer + "#cross",
			outer + "#same",
			outer + "#missing",
			inner + "#leaf"
		].map((href, index) => {
			const use = readDOMMethod(document, "createElementNS")(namespace, "use");
			readDOMMethod(use, "setAttribute")("href", href);
			readDOMMethod(use, "setAttribute")("x", String(index * 20));
			readDOMMethod(use, "setAttribute")("pointer-events", "visiblePainted");
			readDOMMethod(root, "append")(use);
			return use;
		});
		readDOMMethod(readDOMProperty(document, "documentElement"), "append")(root);
		const hit = (slot, offset) => readDOMMethod(document, "elementFromPoint")(slot * 20 + offset, 6) === slots[slot];
		const deadline = performance.now() + 1e3;
		let lastMissing = false;
		while (performance.now() < deadline) {
			check();
			const [cross, same, missing, direct] = slots.map((slot) => readDOMProperty(readDOMMethod(slot, "getBBox")(), "width"));
			const ready = same === 16 && missing === 2 && direct === 5 && hit(1, 14) && hit(2, 1) && !hit(2, 14) && hit(3, 2);
			if (ready && cross === 16 && hit(0, 14)) return true;
			const nestedMissing = ready && cross === 2 && hit(0, 1) && !hit(0, 14);
			if (lastMissing && nestedMissing) return false;
			lastMissing = nestedMissing;
			await new Promise((resolve) => setTimeout(resolve, 16));
		}
		return;
	} finally {
		readDOMMethod(root, "remove")();
		URL.revokeObjectURL(outer);
		URL.revokeObjectURL(inner);
	}
}
// node_modules/html-to-image/es/svg-fragment.js
var controls = [
	[
		"k%E9",
		"#ff0000",
		"ascii"
	],
	[
		"ké",
		"#00ff00",
		"isomorphic"
	],
	[
		"k�",
		"#0000ff",
		"utf8"
	],
	[
		"%6B%E9",
		"#000000",
		"raw"
	]
];
async function measureSVGFragmentDecoding(document, options) {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2" height="1"><defs>${controls.map(([id, fill]) => `<rect id="link-${id}" width="1" height="1" fill="${fill}"/><pattern id="paint-${id}" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="${fill}"/></pattern>`).join("")}</defs><use href="#link-%6B%E9"/><rect x="1" width="1" height="1" fill="url(#paint-%6B%E9)"/></svg>`;
	try {
		const image = await createImage("data:image/svg+xml," + encodeURIComponent(svg), options);
		const canvas = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(canvas, "width", 2);
		writeDOMProperty(canvas, "height", 1);
		const context = readDOMMethod(canvas, "getContext")("2d");
		if (!context) return {};
		readDOMMethod(context, "drawImage")(image, 0, 0);
		const { data } = readDOMMethod(context, "getImageData")(0, 0, 2, 1);
		const mode = (offset) => {
			var _a;
			if (data[offset + 3] !== 255) return void 0;
			const color = data.slice(offset, offset + 3).reduce((rgb, channel) => rgb * 256 + channel, 0);
			return (_a = controls.find(([, hex]) => Number.parseInt(hex.slice(1), 16) === color)) === null || _a === void 0 ? void 0 : _a[2];
		};
		return {
			link: mode(0),
			paint: mode(4)
		};
	} catch (_a) {
		return {};
	}
}
function decodeSVGFragment(fragment, authoredFragment, encoding, charset = "utf-8") {
	const unescape = (value, escapes) => value.replace(escapes, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
	if (authoredFragment !== void 0) {
		if (encoding === "ascii") return unescape(authoredFragment, /%([0-7][\da-f])/gi);
		if (encoding === "raw") return authoredFragment;
	}
	if (encoding === "utf8" || encoding === "ascii") {
		const bytes = unescape(fragment, /%([\da-f]{2})/gi);
		return new TextDecoder(encoding === "ascii" ? charset : "utf-8", { ignoreBOM: true }).decode(Uint8Array.from(bytes, (byte) => byte.charCodeAt(0)));
	}
	try {
		return decodeURIComponent(fragment.replace(/%(?![\da-f]{2})/gi, "%25"));
	} catch (_a) {
		if (encoding === "isomorphic") return unescape(fragment, /%([\da-f]{2})/gi);
		return;
	}
}
function encodeLocalSVGFragment(id, escaped, encoding) {
	if (encoding === "raw") return id;
	if (encoding !== "ascii") return escaped;
	return Array.from(id, (character) => character.charCodeAt(0) < 128 ? encodeURIComponent(character) : character).join("");
}
// node_modules/html-to-image/es/svg-references.js
var svgNamespace = "http://www.w3.org/2000/svg";
var xlinkNamespace = "http://www.w3.org/1999/xlink";
var xmlNamespace = "http://www.w3.org/XML/1998/namespace";
function getSVGReference(node) {
	var _a, _b;
	return (_b = (_a = readDOMMethod(node, "getAttribute")("href")) !== null && _a !== void 0 ? _a : readDOMMethod(node, "getAttributeNS")(xlinkNamespace, "href")) !== null && _b !== void 0 ? _b : readDOMMethod(node, "getAttribute")("xlink:href");
}
function setSVGReference(node, value) {
	readDOMMethod(node, "setAttribute")("href", value);
	const legacy = readDOMMethod(node, "getAttributeNodeNS")(xlinkNamespace, "href") || readDOMMethod(node, "getAttributeNode")("xlink:href");
	if (legacy) writeDOMProperty(legacy, "value", value);
}
var paintProperties = [
	"fill",
	"stroke",
	"filter",
	"clip-path",
	"mask",
	"marker",
	"marker-start",
	"marker-mid",
	"marker-end",
	"cursor",
	"background",
	"background-image",
	"mask-image",
	"-webkit-mask",
	"-webkit-mask-image"
];
var paintPropertySet = new Set(paintProperties);
var svgMotion = "animate,animateColor,animateMotion,animateTransform,set,discard";
var definitionLinks = /* @__PURE__ */ new Set([
	"use",
	"linearGradient",
	"radialGradient",
	"pattern",
	"textPath",
	"mpath"
]);
var SVGReferenceState = class {
	constructor(input) {
		this.closed = false;
		this.scopesOwned = /* @__PURE__ */ new Set();
		this.held = /* @__PURE__ */ new Set();
		this.abort = () => {
			var _a;
			return this.dispose({ error: (_a = this.signal) === null || _a === void 0 ? void 0 : _a.reason });
		};
		this.scopes = /* @__PURE__ */ new Map();
		this.external = /* @__PURE__ */ new Map();
		this.copies = /* @__PURE__ */ new Map();
		this.origins = /* @__PURE__ */ new WeakMap();
		this.aliases = /* @__PURE__ */ new Map();
		this.visited = /* @__PURE__ */ new WeakSet();
		this.primary = /* @__PURE__ */ new WeakSet();
		this.ids = /* @__PURE__ */ new Set();
		this.styledScopes = /* @__PURE__ */ new Map();
		this.fragmentRoots = /* @__PURE__ */ new WeakMap();
		this.activeUses = /* @__PURE__ */ new Map();
		this.input = input;
	}
	check() {
		if (this.closed) throw this.reason;
	}
	active() {
		this.check();
		return this.input;
	}
	get source() {
		return this.active().source;
	}
	get root() {
		return this.active().root;
	}
	get options() {
		return this.active().options;
	}
	get cloneLocal() {
		return this.active().cloneLocal;
	}
	watch(signal) {
		this.signal = signal;
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) this.abort();
		else signal === null || signal === void 0 || signal.addEventListener("abort", this.abort, { once: true });
		this.check();
	}
	afterAwait(value) {
		this.check();
		return value;
	}
	ownScope(scope) {
		this.check();
		this.scopesOwned.add(scope);
		return scope;
	}
	scopeRoot(scope) {
		this.check();
		if (!scope.root) throw new Error("Missing active SVG scope root");
		return scope.root;
	}
	hold(input) {
		this.check();
		this.held.add(input);
		return input;
	}
	read(input) {
		this.check();
		if (!input.original || !input.scope) throw new Error("SVG reference callback finished");
		return input;
	}
	release(input) {
		input.original = void 0;
		input.scope = void 0;
		this.held.delete(input);
	}
	dispose(failure) {
		var _a, _b;
		if (this.closed) return this.cleanupFailure;
		this.closed = true;
		this.reason = failure ? failure.error : new DOMException("SVG reference operation finished", "AbortError");
		(_a = this.signal) === null || _a === void 0 || _a.removeEventListener("abort", this.abort);
		this.signal = void 0;
		try {
			(_b = this.styleEnvironment) === null || _b === void 0 || _b.dispose();
		} catch (error) {
			this.cleanupFailure = { error };
		}
		this.styleEnvironment = void 0;
		if (this.input) {
			this.input.source = void 0;
			this.input.root = void 0;
			this.input.options = void 0;
			this.input.cloneLocal = void 0;
		}
		this.input = void 0;
		this.held.forEach((input) => this.release(input));
		this.held.clear();
		this.scopesOwned.forEach((scope) => {
			var _a;
			scope.root = void 0;
			(_a = scope.ids) === null || _a === void 0 || _a.clear();
			scope.ids = void 0;
			scope.styleHost = void 0;
			scope.fragmentScope = void 0;
		});
		this.scopesOwned.clear();
		this.scopes.clear();
		this.external.clear();
		this.copies.clear();
		this.aliases.clear();
		this.ids.clear();
		this.styledScopes.clear();
		this.activeUses.clear();
		this.origins = /* @__PURE__ */ new WeakMap();
		this.visited = /* @__PURE__ */ new WeakSet();
		this.primary = /* @__PURE__ */ new WeakSet();
		this.fragmentRoots = /* @__PURE__ */ new WeakMap();
		this.sourceScope = void 0;
		this.targetDocument = void 0;
		this.definitions = void 0;
		this.stylePolicy = void 0;
		this.fragmentDecoding = void 0;
		this.stylesheetPaintPolicy = void 0;
		this.directPatternPaint = void 0;
		this.crossFileUsePaint = void 0;
		this.externalSetPaint = void 0;
		this.pageStyles = void 0;
		return this.cleanupFailure;
	}
};
async function embedSVGReferences(source, root, options, cloneLocal) {
	if (readDOMProperty(root, "namespaceURI") !== "http://www.w3.org/2000/svg" && !readDOMMethod(root, "matches")("[style*=\"url(\"]") && !readDOMMethod(root, "querySelector")("svg,[style*=\"url(\"]")) return;
	const state = new SVGReferenceState({
		source,
		root,
		options,
		cloneLocal
	});
	let failure;
	let cleanup;
	try {
		await runSVGReferences(state);
	} catch (error) {
		failure = { error };
		throw error;
	} finally {
		cleanup = state.dispose(failure);
	}
	if (cleanup) throw cleanup.error;
}
async function runSVGReferences(state) {
	var _a;
	const task = getTask(state.options);
	const loader = getResourceLoader(state.options);
	const loadedFontFamilies = [];
	(_a = readOptionalDOMMethod(readDOMProperty(readDOMProperty(state.source, "ownerDocument"), "fonts"), "forEach")) === null || _a === void 0 || _a((font) => {
		state.check();
		if (readDOMProperty(font, "status") === "loaded") loadedFontFamilies.push(readDOMProperty(font, "family"));
	});
	state.targetDocument = readDOMProperty(state.root, "ownerDocument");
	state.pageStyles = snapshotSVGPageStyles(readDOMProperty(state.source, "ownerDocument"), (resource, error) => {
		state.check();
		return loader.reportFailure(resource, "stylesheet", error, "omit", { prefix: "Unable to read native page CSS for an external SVG: " });
	});
	state.styleEnvironment = createSVGStyleEnvironment(readDOMProperty(state.source, "ownerDocument"), task === null || task === void 0 ? void 0 : task.context.signal);
	state.watch(task === null || task === void 0 ? void 0 : task.context.signal);
	let fragmentSequence = 0;
	const fragmentKey = (scope) => {
		state.check();
		if (!scope) return 0;
		let key = state.fragmentRoots.get(state.scopeRoot(scope));
		if (!key) {
			key = ++fragmentSequence;
			state.fragmentRoots.set(state.scopeRoot(scope), key);
		}
		return key;
	};
	const nativeInstance = (instance, value) => {
		state.check();
		const original = task === null || task === void 0 ? void 0 : task.getCloneSource(instance);
		if (!original || !readDOMProperty(original, "isConnected") || readDOMProperty(original, "localName") !== "use") return false;
		try {
			const href = getSVGReference(original);
			if (href == null || new URL(href, readDOMProperty(original, "baseURI")).href !== new URL(value, readDOMProperty(original, "baseURI")).href) return false;
			const box = readDOMMethod(original, "getBBox")();
			return readDOMProperty(box, "width") > 0 || readDOMProperty(box, "height") > 0;
		} catch (_a) {
			return false;
		}
	};
	const nativeStylePolicy = () => {
		state.check();
		state.stylePolicy || (state.stylePolicy = state.styleEnvironment.measurePolicy(() => {
			state.check();
			return task === null || task === void 0 ? void 0 : task.check();
		}, (error) => {
			state.check();
			loader.reportFailure("external-svg-style-import-probe", "stylesheet", error, "preserve", { prefix: "Native SVG import capabilities could not be measured; retaining the measured base stylesheet scope: " });
		}, (error) => {
			state.check();
			loader.reportFailure("external-svg-fragment-scope-probe", "image", error, "preserve", { prefix: "Native SVG fragment scope could not be measured; retaining existing fragment definitions: " });
		}, (error) => {
			state.check();
			loader.reportFailure("external-svg-relative-paint-base-probe", "image", error, "preserve", { prefix: "Native SVG relative paint base could not be measured; retaining existing URLs: " });
		}, true).catch((error) => {
			state.check();
			task === null || task === void 0 || task.check();
			loader.reportFailure("external-svg-style-probe", "stylesheet", error, "preserve", { prefix: "Native SVG stylesheet scope could not be measured; retaining existing definition styles: " });
		}));
		return state.stylePolicy;
	};
	const nativeStylesheetPaintPolicy = () => {
		state.check();
		state.stylesheetPaintPolicy || (state.stylesheetPaintPolicy = (async () => {
			const probe = createSVGStyleEnvironment(readDOMProperty(state.source, "ownerDocument"), task === null || task === void 0 ? void 0 : task.context.signal, false);
			try {
				const document = state.afterAwait(await probe.getDocument(true));
				return state.afterAwait(await detectStylesheetPaint(document, () => state.check(), task === null || task === void 0 ? void 0 : task.context.signal));
			} finally {
				probe.dispose();
			}
		})().catch((error) => {
			state.check();
			loader.reportFailure("external-svg-stylesheet-paint-probe", "image", error, "preserve", { prefix: "Native SVG stylesheet paint could not be measured; retaining existing URLs: " });
		}));
		return state.stylesheetPaintPolicy;
	};
	const nativeDirectPatternPaint = () => {
		var _a;
		state.check();
		(_a = state.directPatternPaint) !== null && _a !== void 0 || (state.directPatternPaint = (async () => {
			const probe = createSVGStyleEnvironment(readDOMProperty(state.source, "ownerDocument"), task === null || task === void 0 ? void 0 : task.context.signal, false);
			try {
				const document = state.afterAwait(await probe.getDocument(true));
				return state.afterAwait(await detectDirectSVGPatternPaint(document, () => state.check()));
			} finally {
				probe.dispose();
			}
		})().catch(() => {
			state.check();
		}));
		return state.directPatternPaint;
	};
	const nativeCrossFileUsePaint = () => {
		var _a;
		state.check();
		(_a = state.crossFileUsePaint) !== null && _a !== void 0 || (state.crossFileUsePaint = (async () => {
			const probe = createSVGStyleEnvironment(readDOMProperty(state.source, "ownerDocument"), task === null || task === void 0 ? void 0 : task.context.signal, false);
			try {
				const document = state.afterAwait(await probe.getDocument(true));
				return state.afterAwait(await detectCrossFileSVGUse(document, () => state.check()));
			} finally {
				probe.dispose();
			}
		})().catch(() => {
			state.check();
		}));
		return state.crossFileUsePaint;
	};
	const withoutHash = (value) => {
		state.check();
		const url = new URL(value);
		url.hash = "";
		return url.href;
	};
	const localScope = (node) => {
		state.check();
		const document = readDOMProperty(node, "ownerDocument");
		const tree = readDOMMethod(node, "getRootNode")();
		const root = hasDOMProperty("querySelectorAll", tree) ? tree : document;
		let scope = state.scopes.get(root);
		if (!scope) {
			scope = {
				root,
				url: withoutHash(readDOMProperty(document, "URL")),
				external: false
			};
			state.scopes.set(root, state.ownScope(scope));
		}
		return scope;
	};
	const find = (scope, id) => {
		state.check();
		if (!scope.ids) {
			scope.ids = /* @__PURE__ */ new Map();
			const nodes = copyDOMCollection(readDOMMethod(state.scopeRoot(scope), "querySelectorAll")("[id]"));
			if (readDOMProperty(state.scopeRoot(scope), "nodeType") === Node.ELEMENT_NODE) nodes.unshift(state.scopeRoot(scope));
			nodes.forEach((node) => {
				state.check();
				if (readDOMProperty(node, "id") && !scope.ids.has(readDOMProperty(node, "id"))) scope.ids.set(readDOMProperty(node, "id"), node);
			});
		}
		return scope.ids.get(id);
	};
	state.sourceScope = localScope(state.source);
	[state.root, ...copyDOMCollection(readDOMMethod(state.root, "querySelectorAll")("*"))].forEach((node) => {
		state.check();
		state.primary.add(node);
		if (readDOMProperty(node, "id")) state.ids.add(readDOMProperty(node, "id"));
		const original = task === null || task === void 0 ? void 0 : task.getCloneSource(node);
		if (original) {
			state.copies.set(original, node);
			state.origins.set(node, {
				source: original,
				scope: localScope(original)
			});
		}
	});
	const append = (node) => {
		state.check();
		if (!state.definitions) {
			const holder = readDOMMethod(state.targetDocument, "createElementNS")(svgNamespace, "svg");
			readDOMMethod(holder, "setAttribute")("width", "0");
			readDOMMethod(holder, "setAttribute")("height", "0");
			writeDOMProperty(readDOMProperty(holder, "style"), "cssText", "position:absolute;overflow:hidden");
			state.definitions = readDOMMethod(state.targetDocument, "createElementNS")(svgNamespace, "defs");
			readDOMMethod(holder, "append")(state.definitions);
			readDOMMethod(state.root, "append")(holder);
		}
		readDOMMethod(state.definitions, "append")(node);
	};
	const privateId = () => {
		state.check();
		let id = uuid();
		while (state.ids.has(id)) id = uuid();
		state.ids.add(id);
		return id;
	};
	const baseFor = (node, scope) => {
		state.check();
		if (!scope.external) return readDOMProperty(node, "baseURI");
		const ancestors = [];
		for (let current = node; current; current = readDOMProperty(current, "parentElement")) ancestors.unshift(current);
		return ancestors.reduce((base, current) => {
			state.check();
			const value = readDOMMethod(current, "getAttributeNS")(xmlNamespace, "base");
			return value ? new URL(value, base).href : base;
		}, scope.url);
	};
	const loadScope = (url) => {
		state.check();
		let pending = state.external.get(url);
		if (!pending) {
			pending = (async () => {
				state.check();
				const blob = state.afterAwait(await loader.load(url, "image", getMimeType(url)));
				const finalURL = loader.responseURL(url, "image", getMimeType(url));
				const document = new DOMParser().parseFromString(state.afterAwait(await blob.text()), "image/svg+xml");
				if (readDOMMethod(document, "querySelector")("parsererror") || readDOMProperty(readDOMProperty(document, "documentElement"), "namespaceURI") !== "http://www.w3.org/2000/svg") throw new Error(`Invalid SVG resource: ${url}`);
				if (!state.external.has(finalURL)) state.external.set(finalURL, pending);
				return state.ownScope({
					root: document,
					url: finalURL,
					external: true,
					custom: loader.isCustomResponse(url, "image", getMimeType(url))
				});
			})();
			state.external.set(url, pending);
		}
		return pending;
	};
	const nativeExternalSetPaint = () => {
		state.check();
		state.externalSetPaint || (state.externalSetPaint = (async () => {
			const probe = createSVGStyleEnvironment(readDOMProperty(state.source, "ownerDocument"), task === null || task === void 0 ? void 0 : task.context.signal);
			try {
				const measure = state.afterAwait(await probe.getDocument(true));
				if (state.afterAwait(await detectExternalConstantFillSet(measure, () => state.check(), task === null || task === void 0 ? void 0 : task.context.signal))) return void 0;
				return svgIgnoresDashedClickTiming(measure) ? "ignores-dashed-click" : "constant";
			} finally {
				probe.dispose();
			}
		})().catch((error) => {
			state.check();
			loader.reportFailure("external-svg-constant-fill-set-probe", "image", error, "preserve", { prefix: "Native SVG constant-set paint could not be measured: " });
		}));
		return state.externalSetPaint;
	};
	const mayUseInactiveFill = (original, scope) => {
		var _a;
		return scope.external && ((_a = scope.stylePolicy) === null || _a === void 0 ? void 0 : _a.relativePaint) === "file" && supportedSafari272() && !CSS.supports("-webkit-touch-callout", "none") && hasExternalConstantFillSet(original, state.scopeRoot(scope));
	};
	const inactiveFillDependenciesSafe = async (original, scope) => {
		const dependencies = /* @__PURE__ */ new Map();
		const nodes = [original, ...copyDOMCollection(readDOMMethod(original, "querySelectorAll")("*"))];
		let valid = true;
		nodes.forEach((node) => {
			rewriteSVGStyleURLs(readDOMMethod(readDOMProperty(node, "style"), "getPropertyValue")("fill") || readDOMMethod(node, "getAttribute")("fill") || "", (reference) => {
				if (reference.startsWith("#")) return void 0;
				try {
					const target = new URL(reference, baseFor(node, scope));
					const id = decodeSVGFragment(target.hash.slice(1));
					if (!id) {
						valid = false;
						return;
					}
					target.hash = "";
					let ids = dependencies.get(target.href);
					if (!ids) {
						ids = /* @__PURE__ */ new Set();
						dependencies.set(target.href, ids);
					}
					ids.add(id);
				} catch (_a) {
					valid = false;
				}
			});
		});
		if (!valid || dependencies.size === 0) return false;
		const patternSets = state.afterAwait(await nativeExternalSetPaint());
		if (!patternSets) return false;
		return state.afterAwait(await Promise.all(Array.from(dependencies, async ([url, ids]) => {
			try {
				const dependency = url === scope.url ? scope : state.afterAwait(await loadScope(url));
				const isolatedHTTPDocument = dependency !== scope && !scope.custom && !dependency.custom && /^https?:/.test(scope.url) && /^https?:/.test(dependency.url) && new URL(dependency.url).origin === new URL(scope.url).origin;
				return Array.from(ids).every((id) => {
					state.check();
					const paint = dependency === scope ? find(scope, id) : state.scopeRoot(dependency);
					if (!paint) return false;
					const type = readDOMProperty(paint, "nodeType");
					return (type === Node.DOCUMENT_NODE || type === Node.ELEMENT_NODE) && safeConstantFillDependency(paint, id, patternSets, isolatedHTTPDocument);
				});
			} catch (error) {
				state.check();
				task === null || task === void 0 || task.check();
				if (error instanceof ResourceResolverError) throw error;
				return false;
			}
		}))).every(Boolean);
	};
	const copyDefinition = async (original, scope) => {
		state.check();
		const previous = state.aliases.get(original);
		if (previous) return previous;
		if (task === null || task === void 0 ? void 0 : task.isExcludedSource(original)) {
			const missing = privateId();
			state.aliases.set(original, missing);
			return missing;
		}
		const existing = state.copies.get(original);
		if (existing) {
			const id = readDOMProperty(existing, "id") && (state.scopeRoot(scope) === state.scopeRoot(state.sourceScope) || readDOMProperty(existing, "id") !== readDOMProperty(original, "id")) ? readDOMProperty(existing, "id") : privateId();
			writeDOMProperty(existing, "id", id);
			state.aliases.set(original, id);
			state.afterAwait(await visit(existing, scope));
			return id;
		}
		const id = !scope.external && !state.ids.has(readDOMProperty(original, "id")) ? readDOMProperty(original, "id") : privateId();
		state.ids.add(id);
		state.aliases.set(original, id);
		const copy = scope.external ? readDOMMethod(state.targetDocument, "importNode")(original, true) : state.afterAwait(await (0, state.cloneLocal)(original));
		if (!copy) return void 0;
		if (scope.styleHost && scope.stylePolicy) state.afterAwait(await freezeSVGFragmentStyles(original, copy, state.scopeRoot(scope), scope.styleHost, state.afterAwait(await state.styleEnvironment.getDocument()), scope.stylePolicy, (text, style) => {
			state.check();
			return rewriteSVGStyleURLs(text, (value) => {
				state.check();
				if (value.startsWith("#")) return void 0;
				try {
					return new URL(value, baseFor(style, scope)).href;
				} catch (_a) {
					return;
				}
			});
		}, state.pageStyles, (families) => {
			state.check();
			return state.options.fontEmbedCSS != null ? Promise.resolve(state.options.fontEmbedCSS) : state.options.skipFonts ? Promise.resolve("") : getSVGStyleFontCSS(families, loadedFontFamilies, state.source, state.options);
		}, (error) => {
			state.check();
			task === null || task === void 0 || task.check();
			loader.reportFailure("external-svg-font-metrics", "font", error, "preserve", { prefix: "Unable to load a source font for SVG measurement: " });
		}, async (text) => {
			state.check();
			let complete = true;
			return {
				text: state.afterAwait(await prepareSVGFileStyle(text, state.afterAwait(await state.styleEnvironment.getDocument()), scope.stylePolicy, (url) => {
					state.check();
					return loader.load(url, "stylesheet", "text/css");
				}, async () => {
					state.check();
					task === null || task === void 0 || task.check();
					state.afterAwait(await (task === null || task === void 0 ? void 0 : task.maybeYieldClone()));
				}, (url, error) => {
					state.check();
					complete = false;
					task === null || task === void 0 || task.check();
					if (error instanceof ResourceResolverError) throw error;
					loader.reportFailure(url, "stylesheet", error, "omit");
				})),
				complete
			};
		}, (node) => baseFor(node, scope), scope.url, nativeStylesheetPaintPolicy, mayUseInactiveFill(original, scope) ? state.afterAwait(await inactiveFillDependenciesSafe(original, scope)) : false));
		readDOMMethod(copy, "setAttribute")("id", id);
		const register = (native, node) => {
			state.check();
			const old = state.copies.get(native);
			if (old && !state.primary.has(old)) {
				readDOMMethod(node, "replaceWith")(old);
				return;
			}
			state.origins.set(node, {
				source: native,
				scope
			});
			if (!old) state.copies.set(native, node);
			if (readDOMProperty(native, "id") && node !== copy) {
				const alias = old && state.primary.has(old) ? privateId() : state.aliases.get(native) || (scope.external || state.ids.has(readDOMProperty(native, "id")) ? privateId() : readDOMProperty(native, "id"));
				state.ids.add(alias);
				if (!old || !state.primary.has(old)) state.aliases.set(native, alias);
				readDOMMethod(node, "setAttribute")("id", alias);
			}
			if (scope.external) copyDOMCollection(readDOMProperty(native, "children")).forEach((child, index) => {
				state.check();
				return register(child, readDOMProperty(readDOMProperty(node, "children"), index));
			});
		};
		register(original, copy);
		if (!scope.external) copyDOMCollection(readDOMMethod(copy, "querySelectorAll")("*")).forEach((node) => {
			state.check();
			const native = task === null || task === void 0 ? void 0 : task.getCloneSource(node);
			if (native && readDOMMethod(copy, "contains")(node)) register(native, node);
		});
		append(copy);
		state.afterAwait(await visit(copy, scope));
		return id;
	};
	const fragmentMode = async (kind) => {
		state.check();
		state.fragmentDecoding || (state.fragmentDecoding = measureSVGFragmentDecoding(state.targetDocument, state.options));
		return state.afterAwait(await state.fragmentDecoding)[kind];
	};
	const localReference = async (id, kind) => {
		const escaped = encodeURIComponent(id);
		if (escaped === id) return "#" + escaped;
		return "#" + encodeLocalSVGFragment(id, escaped, await fragmentMode(kind));
	};
	const reference = async (value, original, scope, link, directFill = false) => {
		var _a;
		state.check();
		if (!value.trim()) return value;
		const instance = link && readDOMProperty(link, "localName") === "use" ? link : void 0;
		const kind = link ? "link" : "paint";
		let target;
		let id;
		try {
			target = new URL(value, baseFor(original, scope));
			const fragment = target.hash.slice(1);
			id = decodeSVGFragment(fragment);
			const authoredFragment = value.startsWith("#") ? value.slice(1) : void 0;
			if (fragment.includes("%") || (authoredFragment === null || authoredFragment === void 0 ? void 0 : authoredFragment.includes("%"))) {
				const charset = readDOMProperty(readDOMProperty(original, "ownerDocument"), "characterSet");
				if (id === void 0 || (authoredFragment === null || authoredFragment === void 0 ? void 0 : authoredFragment.includes("%")) || charset !== "UTF-8") id = decodeSVGFragment(fragment, authoredFragment, await fragmentMode(kind), charset);
			}
		} catch (_b) {
			state.check();
			return value;
		}
		if (id === void 0) return value;
		if (!target.hash && !instance) return scope.external ? target.href : value;
		target.hash = "";
		const local = value.startsWith("#") || target.href === scope.url;
		const edgeKey = JSON.stringify([target.href, id]);
		const active = instance && state.activeUses.get(edgeKey);
		if (active) {
			const alias = state.aliases.get(active);
			if (alias) return localReference(alias, kind);
		}
		let owner;
		let definition;
		try {
			if (instance && !id && !local) {
				const policy = state.afterAwait(await nativeStylePolicy());
				if (policy && !policy.whole) return "";
			}
			owner = local ? scope : target.href === state.sourceScope.url ? state.sourceScope : state.afterAwait(await loadScope(target.href));
			if (owner.external && instance) {
				const policy = state.afterAwait(await nativeStylePolicy());
				if (policy) {
					const fragmentScope = scope.external ? scope.fragmentScope : !owner.custom || nativeInstance(instance, value) ? scope : void 0;
					const key = JSON.stringify([
						owner.url,
						svgStyleContextKey(instance),
						fragmentKey(fragmentScope)
					]);
					let styled = state.styledScopes.get(key);
					if (!styled) {
						styled = Object.assign(Object.assign({}, owner), {
							root: readDOMMethod(state.scopeRoot(owner), "cloneNode")(true),
							ids: void 0,
							styleHost: instance,
							stylePolicy: policy,
							fragmentScope
						});
						state.styledScopes.set(key, state.ownScope(styled));
					}
					owner = styled;
				}
			}
			definition = id ? find(owner, id) : readDOMProperty(state.scopeRoot(owner), "nodeType") === Node.DOCUMENT_NODE ? readDOMProperty(state.scopeRoot(owner), "documentElement") : readDOMProperty(state.scopeRoot(owner), "nodeType") === Node.ELEMENT_NODE ? state.scopeRoot(owner) : void 0;
			if (!definition || readDOMProperty(definition, "namespaceURI") !== "http://www.w3.org/2000/svg") definition = void 0;
			if (!definition && owner.external) throw new Error(`SVG symbol not found: ${target.href}#${id}`);
		} catch (error) {
			state.check();
			task === null || task === void 0 || task.check();
			if (error instanceof ResourceResolverError) throw error;
			loader.reportFailure(target.href, "image", error, "preserve");
			return value;
		}
		if (!definition) return value;
		if (instance && scope.external && scope.stylePolicy && owner.external && owner.url !== scope.url && owner.url === target.href && !scope.custom && !owner.custom && [
			"http:",
			"https:",
			"blob:"
		].includes(target.protocol) && target.origin === new URL(scope.url).origin && target.origin === new URL(state.sourceScope.url).origin && supportedSafari272() && !state.options.onClone && !state.options.onCloneNode && !state.options.fetchRequestInit && !state.options.cacheBust && state.options.includeQueryParams !== false && !((_a = state.options.plugins) === null || _a === void 0 ? void 0 : _a.some(({ transformClone }) => transformClone)) && !readDOMMethod(state.scopeRoot(scope), "querySelector")(svgMotion) && state.afterAwait(await nativeCrossFileUsePaint()) === false) return "";
		if (directFill && owner.external && !owner.custom && owner.url === target.href && (target.protocol === "http:" || target.protocol === "https:" || target.protocol === "blob:" && target.origin !== "null" && target.href !== scope.url) && target.origin === new URL(scope.url).origin && readDOMProperty(definition, "localName") === "pattern" && !getSVGReference(definition) && !readDOMMethod(state.scopeRoot(owner), "querySelector")(svgMotion)) {
			const nativePaint = state.afterAwait(await nativeDirectPatternPaint());
			if (nativePaint !== void 0 && (task === null || task === void 0 ? void 0 : task.svgShapeGrid) && readDOMProperty(original, "localName") !== "rect") task.svgShapePaint = true;
			if (nativePaint === false) return "";
		}
		if (instance) state.activeUses.set(edgeKey, definition);
		try {
			const alias = state.afterAwait(await copyDefinition(definition, owner));
			return alias ? localReference(alias, kind) : value;
		} finally {
			if (instance) state.activeUses.delete(edgeKey);
		}
	};
	const patternFillFallback = (value, paint) => {
		var _a, _b;
		const { original, scope } = state.read(paint);
		const name = readDOMProperty(original, "localName");
		if (readDOMProperty(original, "namespaceURI") !== "http://www.w3.org/2000/svg" || name !== "rect" && (!(task === null || task === void 0 ? void 0 : task.svgShapeGrid) || ![
			"circle",
			"ellipse",
			"path",
			"polygon",
			"polyline"
		].includes(name)) || state.options.onClone || state.options.onCloneNode || ((_a = state.options.style) === null || _a === void 0 ? void 0 : _a.fill) !== void 0 || state.options.fetchRequestInit || state.options.cacheBust || state.options.includeQueryParams === false || ((_b = state.options.plugins) === null || _b === void 0 ? void 0 : _b.some(({ transformClone }) => transformClone))) return void 0;
		const fill = explicitSVGFill(value);
		if (!fill || fill.url.startsWith("#")) return void 0;
		const authored = explicitSVGFill(readDOMMethod(readDOMProperty(original, "style"), "getPropertyValue")("fill") || readDOMMethod(original, "getAttribute")("fill") || "");
		if (!authored || authored.url.startsWith("#")) return void 0;
		try {
			const base = baseFor(original, scope);
			const href = new URL(fill.url, base).href;
			if (new URL(authored.url, base).href !== href) return void 0;
			if (scope.external) {
				const host = scope.styleHost;
				const native = host && (task === null || task === void 0 ? void 0 : task.getCloneSource(host));
				const nativeHref = native && getSVGReference(native);
				const owner = state.scopeRoot(scope);
				const carrier = new URL(scope.url);
				if (!scope.stylePolicy || scope.stylePolicy.page || scope.custom || ![
					"http:",
					"https:",
					"blob:"
				].includes(carrier.protocol) || carrier.origin === "null" || carrier.origin !== new URL(state.sourceScope.url).origin || !/^(?:https?:\/\/|blob:|\/)/i.test(authored.url) || !host || !native || !nativeHref || !nativeInstance(host, nativeHref) || withoutHash(new URL(nativeHref, readDOMProperty(native, "baseURI")).href) !== scope.url || readDOMMethod(original, "closest")("pattern,mask,marker,clipPath") || readDOMMethod(owner, "querySelector")(svgMotion + ",style,link") || copyDOMCollection(readDOMProperty(owner, "childNodes")).some((node) => readDOMProperty(node, "nodeType") === Node.PROCESSING_INSTRUCTION_NODE)) return void 0;
				return fill.fallback;
			}
			const document = readDOMProperty(original, "ownerDocument");
			const view = readDOMProperty(document, "defaultView");
			const getAnimations = readDOMProperty(original, "getAnimations");
			if (!view || !readDOMProperty(original, "isConnected") || document !== readDOMProperty(state.source, "ownerDocument") || document !== state.scopeRoot(scope) || readDOMMethod(original, "closest")("defs,symbol,pattern,mask,marker,clipPath") || typeof getAnimations !== "function" || Reflect.apply(getAnimations, original, []).length !== 0 || readDOMMethod(document, "querySelector")(svgMotion)) return void 0;
			const computed = explicitSVGFill(readDOMMethod(readDOMMethod(view, "getComputedStyle")(original), "getPropertyValue")("fill"));
			if (computed && !computed.url.startsWith("#") && new URL(computed.url, base).href === href) return fill.fallback;
		} catch (_c) {}
	};
	function paintValue(value, original, scope, property) {
		state.check();
		return paintScope(value, state.hold({
			original,
			scope
		}), property);
	}
	async function paintScope(value, paint, property) {
		state.check();
		try {
			const fallback = property === "fill" ? patternFillFallback(value, paint) : void 0;
			let frozenFill;
			const resolvedValue = state.afterAwait(await rewriteSVGStyleURLsAsync(value, async (url) => {
				var _a;
				state.check();
				let resolved = url;
				if (property.startsWith("background") || property === "cursor") {
					if (state.read(paint).scope.external) resolved = new URL(resolved, baseFor(state.read(paint).original, state.read(paint).scope)).href;
				} else {
					resolved = state.afterAwait(await reference(resolved, state.read(paint).original, state.read(paint).scope.external && ((_a = state.read(paint).scope.stylePolicy) === null || _a === void 0 ? void 0 : _a.fragment) === "page" && resolved.startsWith("#") ? state.read(paint).scope.fragmentScope || state.read(paint).scope : state.read(paint).scope, void 0, fallback !== void 0));
					if (resolved === "") frozenFill = fallback;
				}
				return resolved === url ? void 0 : resolved;
			}));
			return frozenFill !== null && frozenFill !== void 0 ? frozenFill : resolvedValue;
		} finally {
			state.release(paint);
		}
	}
	async function visit(node, fallback) {
		state.check();
		if (state.visited.has(node)) return;
		state.visited.add(node);
		task === null || task === void 0 || task.check();
		state.afterAwait(await (task === null || task === void 0 ? void 0 : task.maybeYieldClone()));
		const origin = state.origins.get(node);
		const original = (origin === null || origin === void 0 ? void 0 : origin.source) || state.source;
		const scope = (origin === null || origin === void 0 ? void 0 : origin.scope) || fallback;
		if (readDOMProperty(node, "namespaceURI") === "http://www.w3.org/2000/svg") {
			const href = getSVGReference(node);
			if (href && definitionLinks.has(readDOMProperty(node, "localName"))) setSVGReference(node, state.afterAwait(await reference(href, original, scope, node)));
			else if (href && scope.external && ["image", "feImage"].includes(readDOMProperty(node, "localName"))) setSVGReference(node, new URL(href, baseFor(original, scope)).href);
			const attributes = copyDOMCollection(readDOMProperty(node, "attributes"));
			for (let index = 0; index < attributes.length; index += 1) {
				const attribute = attributes[index];
				if (paintPropertySet.has(readDOMProperty(attribute, "localName"))) writeDOMProperty(attribute, "value", state.afterAwait(await paintValue(readDOMProperty(attribute, "value"), original, scope, readDOMProperty(attribute, "localName"))));
			}
		}
		const style = readDOMProperty(node, "style");
		if (style) for (let index = 0; index < paintProperties.length; index += 1) {
			const property = paintProperties[index];
			if (readDOMMethod(style, "getPropertyValue")(property).includes("url(")) {
				const value = state.afterAwait(await paintValue(readDOMMethod(style, "getPropertyValue")(property), original, scope, property));
				readDOMMethod(style, "setProperty")(property, value, readDOMMethod(style, "getPropertyPriority")(property));
			}
		}
		const children = copyDOMCollection(readDOMProperty(node, "children"));
		for (let index = 0; index < children.length; index += 1) state.afterAwait(await visit(children[index], scope));
	}
	state.afterAwait(await visit(state.root, state.sourceScope));
}
// node_modules/html-to-image/es/embed-images.js
async function embedProp(propName, style, baseURI, options, shorthand) {
	const value = readDOMMethod(style, "getPropertyValue");
	if (!value(propName) && shorthand) propName = shorthand;
	const before = value(propName);
	if (!before) return false;
	const after = await embedResources(before, baseURI, options);
	if (after === before) return false;
	const priority = readDOMMethod(style, "getPropertyPriority");
	const set = readDOMMethod(style, "setProperty");
	const border = propName === "mask" || propName === "-webkit-mask" ? copyDOMCollection(style).filter((name) => /^(?:mask-border|-webkit-mask-box-image)(?:-|$)/.test(name)).map((name) => ({
		name,
		value: value(name),
		priority: priority(name)
	})) : [];
	set(propName, after, priority(propName));
	border.forEach((entry) => {
		if (entry.value && (value(entry.name) !== entry.value || priority(entry.name) !== entry.priority)) set(entry.name, entry.value, entry.priority);
	});
	return value(propName) !== before;
}
async function embedBackground(style, baseURI, options) {
	if (!style) return false;
	const background = await embedProp("background-image", style, baseURI, options, "background");
	const mask = await embedProp("mask-image", style, baseURI, options, "mask");
	const webkitMask = await embedProp("-webkit-mask-image", style, baseURI, options, "-webkit-mask");
	const border = await embedProp("mask-border-source", style, baseURI, options, "mask-border");
	const webkitBorder = await embedProp("-webkit-mask-box-image-source", style, baseURI, options, "-webkit-mask-box-image");
	return background || mask || webkitMask || border || webkitBorder;
}
async function embedStyleRules(node, options, context) {
	if (readDOMProperty(node, "localName") !== "style" || !readDOMProperty(node, "textContent")) return;
	const parserDocument = context.parserDocument || (context.parserDocument = readDOMMethod(readDOMProperty(readDOMProperty(node, "ownerDocument"), "implementation"), "createHTMLDocument")());
	const parser = Reflect.apply(readDOMProperty(parserDocument, "createElement"), parserDocument, ["style"]);
	const type = readDOMMethod(node, "getAttribute")("type");
	if (type) readDOMMethod(parser, "setAttribute")("type", type);
	writeDOMProperty(parser, "textContent", readDOMProperty(node, "textContent"));
	readDOMMethod(readDOMProperty(parserDocument, "head"), "append")(parser);
	try {
		const sheet = readDOMProperty(parser, "sheet");
		if (!sheet) return;
		const baseURI = readDOMProperty(node, "baseURI");
		let changed = false;
		const visit = async (rules) => {
			await Promise.all(copyDOMCollection(rules).map(async (rule) => {
				if (readDOMProperty(rule, "type") === CSSRule.STYLE_RULE) changed = await embedBackground(readDOMProperty(rule, "style"), baseURI, options) || changed;
				if (hasDOMProperty("cssRules", rule)) await visit(readDOMProperty(rule, "cssRules"));
			}));
		};
		await visit(readDOMProperty(sheet, "cssRules"));
		if (changed) writeDOMProperty(node, "textContent", serializeStyleRules(readDOMProperty(sheet, "cssRules")));
	} finally {
		readDOMMethod(readDOMProperty(parserDocument, "head"), "removeChild")(parser);
	}
}
var responsiveImages = /* @__PURE__ */ new WeakMap();
function pictureSources(image) {
	const picture = readDOMProperty(image, "parentElement");
	const sources = [];
	if (!picture || !isInstanceOfElement(picture, HTMLPictureElement)) return sources;
	const children = copyDOMCollection(readDOMProperty(picture, "children"));
	if (children.some((child) => child !== image && isInstanceOfElement(child, HTMLImageElement))) return;
	for (let i = 0; i < children.length; i += 1) {
		const child = children[i];
		if (child === image) break;
		if (isInstanceOfElement(child, HTMLSourceElement) && readDOMProperty(child, "srcset")) sources.push(child);
	}
	return sources;
}
function responsiveInputs(image, sources) {
	const imageAttribute = readDOMMethod(image, "getAttribute");
	return JSON.stringify([
		readDOMProperty(image, "baseURI"),
		imageAttribute("src"),
		imageAttribute("srcset"),
		imageAttribute("sizes"),
		sources.map((source) => {
			const attribute = readDOMMethod(source, "getAttribute");
			return [
				"srcset",
				"sizes",
				"media",
				"type"
			].map((name) => attribute(name));
		})
	]);
}
var responsivePngDataURLLimit = 1e6;
var singleDensityCandidate = /^(\S+)(?:[\t\n\f\r ]+((?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)x)?$/;
var fixedSourceSize = /^[\t\n\f\r ]*([1-9]\d*)(?:\.0+)?px[\t\n\f\r ]*$/i;
function responsiveSrcset(candidate) {
	return readDOMProperty(candidate, "srcset").replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, "");
}
function matchesUnitDensityWidthCandidate(candidate, srcset, selected) {
	var _a;
	const size = (_a = fixedSourceSize.exec(readDOMProperty(candidate, "sizes"))) === null || _a === void 0 ? void 0 : _a[1];
	if (!size || !Number.isSafeInteger(Number(size))) return void 0;
	const descriptor = /^(\S+)[\t\n\f\r ]+([1-9]\d*)w[\t\n\f\r ]*(?:,[\t\n\f\r ]*|$)/;
	const baseURI = readDOMProperty(candidate, "baseURI");
	let matches = false;
	let rest = srcset;
	while (rest) {
		const token = descriptor.exec(rest);
		if (!token || token[1].startsWith(",") || token[1].endsWith(",")) return void 0;
		if (new URL(token[1], baseURI).href === selected) {
			if (token[2] !== size) return void 0;
			matches = true;
		}
		rest = rest.slice(token[0].length);
	}
	return matches;
}
function hasUnitDensitySelection(image, sources, selected) {
	if (!readDOMProperty(image, "complete")) return false;
	let matches = readDOMProperty(image, "src") === selected;
	const candidates = [image, ...sources];
	for (let index = 0; index < candidates.length; index += 1) {
		const candidate = candidates[index];
		const srcset = responsiveSrcset(candidate);
		if (!srcset) continue;
		const token = singleDensityCandidate.exec(srcset);
		if ((token === null || token === void 0 ? void 0 : token[2]) && !/^1(?:\.0+)?$/.test(token[2])) return false;
		try {
			const match = token ? new URL(token[1], readDOMProperty(candidate, "baseURI")).href === selected : matchesUnitDensityWidthCandidate(candidate, srcset, selected);
			if (match === void 0) return false;
			matches || (matches = match);
		} catch (_a) {
			return false;
		}
	}
	return matches;
}
function readResponsivePngSize(url) {
	if (url.length > responsivePngDataURLLimit) return void 0;
	return staticPngSize(url);
}
function matchesOnlyPngDensity(image, url, density) {
	const size = readResponsivePngSize(url);
	if (!size) return false;
	const width = readDOMProperty(image, "naturalWidth");
	const height = readDOMProperty(image, "naturalHeight");
	const encodedMax = Math.max(size.width, size.height);
	const encodedMin = Math.min(size.width, size.height);
	const naturalMax = Math.max(width, height);
	const naturalMin = Math.min(width, height);
	if (!naturalMin || naturalMax === encodedMax && naturalMin === encodedMin) return false;
	const matchesAxis = (natural, encoded) => Math.abs(natural - encoded / density) < 1;
	return matchesAxis(naturalMax, encodedMax) && matchesAxis(naturalMin, encodedMin);
}
function parseSelectedCandidate(source, selected, autoSize = false) {
	var _a, _b;
	const size = (_a = fixedSourceSize.exec(readDOMProperty(source, "sizes"))) === null || _a === void 0 ? void 0 : _a[1];
	const base = readDOMProperty(source, "baseURI");
	let match;
	let widthSet;
	let rest = responsiveSrcset(source);
	try {
		while (rest) {
			const url = (_b = /^[^\t\n\f\r ]+/.exec(rest)) === null || _b === void 0 ? void 0 : _b[0];
			if (!url || url.startsWith(",")) return void 0;
			rest = rest.slice(url.length).replace(/^[\t\n\f\r ]+/, "");
			const bare = url.endsWith(",");
			const reference = bare ? url.slice(0, -1) : url;
			const token = bare ? ["", ""] : /^([^\t\n\f\r ,]*)[\t\n\f\r ]*(?:,[\t\n\f\r ]*|$)/.exec(rest);
			if (!token || reference.endsWith(",")) return void 0;
			const descriptor = token[1];
			const width = /^[1-9]\d*w$/.test(descriptor);
			const number = Number(descriptor.slice(0, -1));
			if (widthSet !== void 0 && width !== widthSet || width && !autoSize && (!size || !Number.isSafeInteger(Number(size))) || descriptor && (!Number.isFinite(number) || number <= 0 || !width && !singleDensityCandidate.test(`${reference} ${descriptor}`))) return void 0;
			widthSet = width;
			if (new URL(reference, base).href === selected) {
				if (match !== void 0) return void 0;
				match = descriptor || "1x";
			}
			rest = rest.slice(token[0].length);
		}
	} catch (_c) {
		return;
	}
	return { descriptor: match };
}
function findStandaloneDensityCandidate(image, selected) {
	if (!readDOMProperty(image, "complete")) return void 0;
	const match = parseSelectedCandidate(image, selected);
	const descriptor = match === null || match === void 0 ? void 0 : match.descriptor;
	if (!descriptor) return void 0;
	if (readDOMProperty(image, "src") === selected && (descriptor.endsWith("w") || !matchesOnlyPngDensity(image, selected, Number(descriptor.slice(0, -1))))) return void 0;
	return { descriptor };
}
function findPictureDensityCandidate(image, sources, selected) {
	if (!readDOMProperty(image, "complete") || readDOMProperty(image, "src") === selected) return void 0;
	let candidate;
	const elements = [image, ...sources];
	for (let index = 0; index < elements.length; index += 1) {
		const match = parseSelectedCandidate(elements[index], selected);
		if (!match) return void 0;
		if (!match.descriptor) continue;
		if (candidate) return void 0;
		candidate = {
			sourceIndex: index === 0 ? void 0 : index - 1,
			descriptor: match.descriptor
		};
	}
	return candidate;
}
function rememberResponsiveImage(source, copy, options, isRoot) {
	const sources = pictureSources(source);
	if (!sources) return;
	if (!sources.length && !readDOMProperty(source, "srcset")) return;
	const url = readDOMProperty(source, "currentSrc");
	if (!url) return;
	const unitDensity = hasUnitDensitySelection(source, sources, url);
	let densityCandidate;
	if (!unitDensity) {
		if (!sources.length) densityCandidate = findStandaloneDensityCandidate(source, url);
		else if (!isRoot) densityCandidate = findPictureDensityCandidate(source, sources, url);
	}
	const auto = !unitDensity && !densityCandidate && !sources.length ? observedAutoImage(source, url, options) : void 0;
	responsiveImages.set(copy, {
		url,
		inputs: responsiveInputs(copy, isRoot ? [] : sources),
		unitDensity,
		densityCandidate: densityCandidate !== null && densityCandidate !== void 0 ? densityCandidate : auto === null || auto === void 0 ? void 0 : auto.densityCandidate,
		scaleDownHeight: auto === null || auto === void 0 ? void 0 : auto.scaleDownHeight
	});
}
var pixelSize = /^\d+(?:\.\d+)?px$/;
function hasZeroBorderAndPadding(value) {
	return [
		"top",
		"right",
		"bottom",
		"left"
	].every((side) => [`padding-${side}`, `border-${side}-width`].every((name) => ["", "0px"].includes(value(name))));
}
var autoImagePngAxisLimit = 2048;
function isLargeScaleDownPng(source, height) {
	const size = readResponsivePngSize(source);
	return size != null && size.width <= autoImagePngAxisLimit && size.height <= autoImagePngAxisLimit && Math.min(size.width, size.height) > height;
}
var autoImageLayoutUnits = 64;
function readOpaqueImageEdge(image, natural, axis, raster) {
	const units = autoImageLayoutUnits;
	const length = 128;
	const origin = natural - 1;
	const probe = readDOMMethod(document, "createElement")("canvas");
	writeDOMProperty(probe, "width", length);
	writeDOMProperty(probe, "height", 1);
	const reader = readDOMMethod(probe, "getContext")("2d", { willReadFrequently: true });
	if (!reader) return void 0;
	if (raster) reader.imageSmoothingEnabled = false;
	if (axis === "width") reader.setTransform(units, 0, 0, raster ? units : 1, -64 * origin, 0);
	else reader.setTransform(0, units, units, 0, -64 * origin, 0);
	reader.drawImage(image, 0, 0);
	const { data } = reader.getImageData(0, 0, length, 1);
	let edge = 3;
	while (edge < data.length && data[edge] === 255) edge += 4;
	if (edge === 3 || edge >= data.length) return void 0;
	for (let offset = edge; offset < data.length; offset += 4) if (data[offset] !== 0) return void 0;
	return origin + (edge - 3) / 256;
}
function hasOpaqueRasterBounds(image, width, height) {
	const probe = readDOMMethod(document, "createElement")("canvas");
	writeDOMProperty(probe, "width", 2);
	writeDOMProperty(probe, "height", 2);
	const reader = readDOMMethod(probe, "getContext")("2d", { willReadFrequently: true });
	if (!reader) return false;
	reader.imageSmoothingEnabled = false;
	const x = width - 1;
	const y = height - 1;
	const sample = (repeat) => {
		const pattern = reader.createPattern(image, repeat);
		if (!pattern) return void 0;
		reader.setTransform(1, 0, 0, 1, -x, -y);
		reader.clearRect(x, y, 2, 2);
		reader.fillStyle = pattern;
		reader.fillRect(x, y, 2, 2);
		return reader.getImageData(0, 0, 2, 2).data;
	};
	const edge = sample("no-repeat");
	if ((edge === null || edge === void 0 ? void 0 : edge[3]) !== 255 || edge[7] || edge[11] || edge[15]) return false;
	const wrap = sample("repeat");
	return (wrap === null || wrap === void 0 ? void 0 : wrap[7]) === 255 && wrap[11] === 255 && wrap[15] === 255;
}
function observedAutoNoneDensity(image, url, dataPng) {
	var _a;
	const size = dataPng ? staticPngSize(url, true) : void 0;
	const descriptor = (_a = parseSelectedCandidate(image, url, true)) === null || _a === void 0 ? void 0 : _a.descriptor;
	if (!(descriptor === null || descriptor === void 0 ? void 0 : descriptor.endsWith("w")) || readDOMProperty(image, "src") === url) return void 0;
	const rasterWidth = Number(descriptor.slice(0, -1));
	const naturalWidth = readDOMProperty(image, "naturalWidth");
	const naturalHeight = readDOMProperty(image, "naturalHeight");
	if (!naturalWidth || !naturalHeight || Math.max(rasterWidth, (size === null || size === void 0 ? void 0 : size.height) || 0, naturalWidth, naturalHeight) > autoImagePngAxisLimit || (dataPng ? rasterWidth !== (size === null || size === void 0 ? void 0 : size.width) : new URL(url).origin !== location.origin)) return void 0;
	if (!dataPng && (naturalHeight - 1) * rasterWidth > (naturalWidth + 1) * autoImagePngAxisLimit) return void 0;
	const width = readOpaqueImageEdge(image, naturalWidth, "width", !dataPng);
	if (width == null) return void 0;
	if (size) {
		if (Math.abs(width * size.height / rasterWidth - naturalHeight) >= 1) return void 0;
	} else {
		const density = rasterWidth / width;
		const height = readOpaqueImageEdge(image, naturalHeight, "height", true);
		if (height == null || density > autoImageLayoutUnits / 4) return void 0;
		const rasterHeight = Math.round(height * density);
		const ratio = rasterHeight / rasterWidth;
		if (rasterHeight < 1 || rasterHeight > autoImagePngAxisLimit || Math.abs(height - width * ratio) > (1 + ratio) / autoImageLayoutUnits || !hasOpaqueRasterBounds(image, rasterWidth, rasterHeight)) return void 0;
	}
	if (readDOMProperty(image, "currentSrc") !== url) return void 0;
	return { descriptor: rasterWidth / width + "x" };
}
function observedAutoImage(image, url, options) {
	var _a, _b;
	const dataPng = url.startsWith("data:image/png;base64,");
	if (options.onClone || options.onCloneNode || options.onImageErrorHandler || options.stylePropertiesForNode || ((_a = options.includeStyleProperties) === null || _a === void 0 ? void 0 : _a.length) || ((_b = options.plugins) === null || _b === void 0 ? void 0 : _b.length) || options.filter || Object.keys(options.style || {}).length || (dataPng ? url.length > responsivePngDataURLLimit : !/^https?:\/\//i.test(url)) || !supportedSafari272()) return void 0;
	try {
		const touch = CSS.supports("-webkit-touch-callout", "none");
		const platform = navigator.platform;
		if (!(touch ? platform === "iPhone" : platform.startsWith("Mac")) || !dataPng && readDOMProperty(image, "src") === url || !readDOMProperty(image, "complete") || readDOMProperty(image, "ownerDocument") !== document || readDOMProperty(image, "loading") !== "lazy" || !/^\s*auto(?:\s*,|\s*$)/i.test(readDOMProperty(image, "sizes"))) return void 0;
		const value = readDOMMethod(readDOMMethod(window, "getComputedStyle")(image), "getPropertyValue");
		const height = value("height");
		const width = value("width");
		const fit = value("object-fit");
		if (fit !== "scale-down" && !(fit === "none" && !touch) || !["", "none"].includes(value("object-view-box")) || !["", "normal"].includes(value("content")) || !["", "from-image"].includes(value("image-orientation")) || !["", "1dppx"].includes(value("image-resolution")) || !hasZeroBorderAndPadding(value) || !pixelSize.test(height) || !pixelSize.test(width)) return void 0;
		if (fit === "none") {
			const densityCandidate = observedAutoNoneDensity(image, url, dataPng);
			return densityCandidate && { densityCandidate };
		}
		const imageHeight = parseFloat(height);
		const probeWidth = Math.min(autoImagePngAxisLimit, Math.ceil(parseFloat(width)));
		if (!imageHeight || !probeWidth || dataPng && !isLargeScaleDownPng(url, imageHeight)) return void 0;
		const probe = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(probe, "width", probeWidth);
		writeDOMProperty(probe, "height", 1);
		const reader = readDOMMethod(probe, "getContext")("2d", { willReadFrequently: true });
		if (!reader) return void 0;
		reader.drawImage(image, 0, -Math.ceil(imageHeight) - 1);
		const { data } = reader.getImageData(0, 0, probeWidth, 1);
		if (readDOMProperty(image, "currentSrc") !== url) return void 0;
		for (let offset = 3; offset < data.length; offset += 4) if (data[offset] === 255) return { scaleDownHeight: height };
	} catch (_c) {}
}
function hasFixedImageBox(image, fit, preservesIntrinsicSize) {
	const value = readDOMMethod(readDOMProperty(image, "style"), "getPropertyValue");
	const animation = value("animation-name");
	if (![
		"fill",
		"contain",
		"cover"
	].includes(fit) && !(preservesIntrinsicSize && ["none", "scale-down"].includes(fit)) || value("all") || animation && animation !== "none" || ["width", "height"].some((name) => !pixelSize.test(value(name))) || ["inline-size", "block-size"].some((name) => {
		const size = value(name);
		return size && !pixelSize.test(size);
	})) return false;
	if ([
		"width",
		"height",
		"inline-size",
		"block-size"
	].some((name) => {
		const min = value(`min-${name}`);
		const max = value(`max-${name}`);
		return min && min !== "auto" && !pixelSize.test(min) || max && max !== "none" && !pixelSize.test(max);
	})) return false;
	let parent = readDOMProperty(image, "parentElement");
	while (parent) {
		const style = readDOMProperty(parent, "style");
		const display = style && readDOMProperty(style, "display");
		if (display !== "contents") return [
			"block",
			"inline",
			"inline-block",
			"flow-root"
		].includes(display);
		parent = readDOMProperty(parent, "parentElement");
	}
	return true;
}
function selectedImage(image, options, context) {
	var _a, _b;
	const snapshot = responsiveImages.get(image);
	if (!snapshot) return;
	responsiveImages.delete(image);
	const { root } = context;
	if (!root || options.onImageErrorHandler) return;
	const value = readDOMMethod(readDOMProperty(image, "style"), "getPropertyValue");
	const fit = value("object-fit");
	const densityCandidate = ["none", "scale-down"].includes(fit) ? snapshot.densityCandidate : void 0;
	const scaleDownFits = fit === "scale-down" && snapshot.scaleDownHeight === value("height") && hasZeroBorderAndPadding(value);
	if (!hasFixedImageBox(image, fit, snapshot.unitDensity || !!densityCandidate || scaleDownFits)) return;
	(_a = context.hasStylesheets) !== null && _a !== void 0 || (context.hasStylesheets = Boolean(copyDOMCollection(readDOMMethod(root, "querySelectorAll")("style, link[rel~=\"stylesheet\" i]")).some((style) => !isUnchangedPseudoStyle(style)) || ((_b = getTask(options)) === null || _b === void 0 ? void 0 : _b.getClonedStyles(root).text)));
	if (context.hasStylesheets) return;
	const sources = pictureSources(image);
	if (!sources || snapshot.inputs !== responsiveInputs(image, sources)) return;
	return {
		url: snapshot.url,
		sources,
		scaleDownPngHeight: scaleDownFits && !isDataUrl(snapshot.url) ? snapshot.scaleDownHeight : void 0,
		density: densityCandidate && {
			source: densityCandidate.sourceIndex === void 0 ? image : sources[densityCandidate.sourceIndex],
			descriptor: densityCandidate.descriptor
		}
	};
}
async function loadScaleDownPng(url, height, options) {
	var _a;
	const type = getMimeType(url);
	const loader = getResourceLoader(options);
	try {
		const blob = await loader.load(url, "image", type);
		if (blob.size > responsivePngDataURLLimit * 3 / 4) return void 0;
		const dataURL = await blobToDataURL(blob.type || !type ? blob : blob.slice(0, blob.size, type));
		if (!isLargeScaleDownPng(dataURL, parseFloat(height))) return void 0;
		await createImage(dataURL, options);
		return dataURL;
	} catch (error) {
		const signal = ((_a = getTask(options)) === null || _a === void 0 ? void 0 : _a.context.signal) || options.signal;
		if (signal === null || signal === void 0 ? void 0 : signal.aborted) throw signal.reason;
		if (error instanceof ResourceResolverError) throw error;
		loader.reportFailure(url, "image", error, "fallback-source", { reason: "decode" });
		return;
	}
}
async function embedImageNode(clonedNode, options, context) {
	var _a;
	const image = isInstanceOfElement(clonedNode, HTMLImageElement) ? clonedNode : void 0;
	const isSVGImage = isInstanceOfElement(clonedNode, SVGImageElement) || readDOMProperty(clonedNode, "namespaceURI") === "http://www.w3.org/2000/svg" && readDOMProperty(clonedNode, "localName") === "feImage";
	if (!image && !isSVGImage) return;
	let selection = image && selectedImage(image, options, context);
	let verifiedPng;
	if (selection === null || selection === void 0 ? void 0 : selection.scaleDownPngHeight) {
		verifiedPng = await loadScaleDownPng(selection.url, selection.scaleDownPngHeight, options);
		if (!verifiedPng) selection = void 0;
	}
	let url = image ? (selection === null || selection === void 0 ? void 0 : selection.url) || readDOMProperty(image, "src") : getSVGReference(clonedNode) || "";
	if (isSVGImage && !url) return;
	if (!isDataUrl(url)) try {
		url = new URL(url, readDOMProperty(clonedNode, "baseURI")).href;
	} catch (_b) {}
	const missing = options.onImageErrorHandler ? "image-error-handler" : "reject";
	const dataURL = verifiedPng !== null && verifiedPng !== void 0 ? verifiedPng : isDataUrl(url) ? url : await resourceToDataURL(url, getMimeType(url), options, "image", missing);
	const activeImage = image && readDOMProperty(readDOMProperty(image, "ownerDocument"), "defaultView") ? image : void 0;
	if (image) {
		writeDOMProperty(image, "loading", "eager");
		writeDOMProperty(image, "srcset", "");
		selection === null || selection === void 0 || selection.sources.forEach((source) => {
			writeDOMProperty(source, "srcset", "");
		});
		if (!activeImage) {
			writeDOMProperty(image, "decoding", "sync");
			writeDOMProperty(image, "crossOrigin", "anonymous");
			writeDOMProperty(image, "src", dataURL);
		}
	}
	try {
		if (!verifiedPng || activeImage) await createImage(dataURL, options, activeImage);
	} catch (error) {
		(_a = getTask(options)) === null || _a === void 0 || _a.check();
		if (image) writeDOMProperty(image, "src", "");
		if (dataURL) getResourceLoader(options).reportFailure(url, "image", error, missing, { reason: "decode" });
		if (options.onImageErrorHandler) {
			await options.onImageErrorHandler.call(clonedNode, new Event("error"));
			return;
		}
		throw error;
	}
	if (image && (selection === null || selection === void 0 ? void 0 : selection.density)) {
		const { source, descriptor } = selection.density;
		if (source !== image) readDOMMethod(source, "removeAttribute")("media");
		writeDOMProperty(source, "srcset", `${dataURL} ${descriptor}`);
		readDOMMethod(image, "removeAttribute")("src");
	}
	if (!image) {
		readDOMMethod(clonedNode, "setAttribute")("href", dataURL);
		readDOMMethod(clonedNode, "removeAttributeNS")("http://www.w3.org/1999/xlink", "href");
	}
}
async function embedChildren(clonedNode, options, context) {
	const deferreds = toArray(readDOMProperty(clonedNode, "childNodes")).map((child) => embedNode(child, options, context));
	await Promise.all(deferreds).then(() => clonedNode);
}
async function embedNode(clonedNode, options, context) {
	if (isInstanceOfElement(clonedNode, Element)) {
		await embedBackground(readDOMProperty(clonedNode, "style"), readDOMProperty(clonedNode, "baseURI"), options);
		await embedImageNode(clonedNode, options, context);
		await embedStyleRules(clonedNode, options, context);
		await embedChildren(clonedNode, options, context);
	}
}
async function embedImages(clonedNode, options) {
	await embedNode(clonedNode, options, { root: clonedNode });
}
async function embedClonedStyles(css, document, options) {
	const style = readDOMMethod(document, "createElement")("style");
	writeDOMProperty(style, "textContent", css);
	await embedStyleRules(style, options, {});
	return readDOMProperty(style, "textContent") || "";
}
// node_modules/html-to-image/es/webkit-video-raster.js
var properties = [
	"width",
	"height",
	"left",
	"top",
	"object-fit",
	"object-position"
];
var pixels$2 = /^-?\d+(?:\.\d+)?px$/;
var percentages$1 = /^(-?\d+(?:\.\d+)?)% (-?\d+(?:\.\d+)?)%$/;
var density = 2;
var candidates = /* @__PURE__ */ new WeakMap();
function selectVideoRaster(root, options, width, height, nativeRatio, pixelRatio) {
	var _a;
	if (nativeRatio !== pixelRatio || !supportedSafari272() || ![width, height].every(Number.isInteger) || width * pixelRatio > 2048 || height * pixelRatio > 2048 || width * height * pixelRatio * pixelRatio > 1048576 || options.canvasWidth != null || options.canvasHeight != null || options.width != null || options.height != null || options.onClone || options.onCloneNode || ((_a = options.plugins) === null || _a === void 0 ? void 0 : _a.some(({ transformClone }) => transformClone)) || Object.keys(options.style || {}).length) return;
	const touchCallout = CSS.supports("-webkit-touch-callout", "none");
	if (pixelRatio === 3 ? !touchCallout || navigator.platform !== "iPhone" : pixelRatio !== 1 && pixelRatio !== density || !navigator.platform.startsWith("Mac") || touchCallout) return;
	const video = readDOMProperty(root, "firstElementChild");
	if (readDOMProperty(root, "ownerDocument") === document && readDOMProperty(root, "localName") === "div" && readDOMProperty(root, "childElementCount") === 1 && video && readDOMProperty(video, "localName") === "video") candidates.set(options, {
		target: new WeakSet([video]),
		pixelRatio
	});
}
var layoutUnit = (value) => Math.trunc(value * 64) / 64;
function ordinaryVideoPaint(value) {
	return ["", "none"].includes(value("object-view-box")) && ["", "auto"].includes(value("image-rendering"));
}
function iPhoneUpsampledContain(geometry, value, rect, viewport, intrinsicWidth, intrinsicHeight) {
	const [width, height, left, top, fit, alignment] = geometry;
	const x = rect.left - viewport.left;
	const y = rect.top - viewport.top;
	if (fit !== "contain" || alignment !== "50% 50%" || value("position") !== "absolute" || ![
		width,
		height,
		left,
		top
	].every((axis) => pixels$2.test(axis)) || parseFloat(width) !== rect.width || parseFloat(height) !== rect.height || parseFloat(left) !== x || parseFloat(top) !== y || ![
		x,
		y,
		rect.width,
		rect.height
	].every((axis) => Number.isInteger(axis * 64)) || rect.width * intrinsicHeight > rect.height * intrinsicWidth || [
		"top",
		"right",
		"bottom",
		"left"
	].some((side) => ["padding-" + side, "border-" + side + "-width"].some((name) => value(name) !== "0px")) || [
		"top-left",
		"top-right",
		"bottom-left",
		"bottom-right"
	].some((corner) => value(`border-${corner}-radius`) !== "0px")) return;
	const fitHeight = layoutUnit(rect.width * intrinsicHeight / intrinsicWidth);
	const fitTop = layoutUnit((rect.height - fitHeight) / 2);
	const frameX = Math.round(x * 3);
	const frameY = Math.round((y + Math.round(fitTop)) * 3);
	const frameRight = Math.round((x + Math.round(rect.width)) * 3);
	const frameBottom = Math.round((y + Math.round(fitTop + fitHeight)) * 3);
	if (frameRight - frameX <= intrinsicWidth || frameBottom - frameY <= intrinsicHeight) return;
	return {
		clip: [
			x * 3,
			y * 3,
			(rect.right - viewport.left) * 3,
			(rect.bottom - viewport.top) * 3
		],
		frame: [
			frameX,
			frameY,
			frameRight,
			frameBottom
		]
	};
}
function videoRootPhase(root, rect, options, video) {
	var _a;
	const viewport = window.visualViewport;
	if (options.filter || ((_a = options.plugins) === null || _a === void 0 ? void 0 : _a.length) || video && document.visibilityState !== "visible" || nodeRoot(root) !== document || window !== readDOMProperty(window, "top") || window.scrollX !== 0 || window.scrollY !== 0 || !viewport || viewport.scale !== 1 || viewport.offsetLeft !== 0 || viewport.offsetTop !== 0 || rect.left < 0 || rect.top < 0 || rect.right > viewport.width || rect.bottom > viewport.height) return;
	const getStyle = readDOMMethod(window, "getComputedStyle");
	for (let ancestor = video !== null && video !== void 0 ? video : root; ancestor; ancestor = nodeProperty(ancestor, "parentElement")) {
		const value = readDOMMethod(getStyle(ancestor), "getPropertyValue");
		if (elementProperty(ancestor, "assignedSlot") || elementProperty(ancestor, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || [
			"transform",
			"translate",
			"scale",
			"rotate",
			"perspective",
			"offset-path",
			"clip-path"
		].some((name) => !["", "none"].includes(value(name))) || !["", "auto"].includes(value("clip")) || ![
			"",
			"1",
			"normal"
		].includes(value("zoom")) || ancestor !== root && ancestor !== video && ["overflow-x", "overflow-y"].some((name) => value(name) !== "visible") || video && (!["", "1"].includes(value("opacity")) || !["", "normal"].includes(value("mix-blend-mode")) || [
			"filter",
			"backdrop-filter",
			"mask-image",
			"-webkit-mask-box-image-source"
		].some((name) => !["", "none"].includes(value(name))))) return;
	}
	return {
		x: rect.left * density % 1,
		y: rect.top * density % 1
	};
}
function freezeVideoRaster(video, options, encodeFrame) {
	const candidate = candidates.get(options);
	if (!(candidate === null || candidate === void 0 ? void 0 : candidate.target.has(video))) return;
	const { pixelRatio } = candidate;
	const nativeCrop = pixelRatio === 1;
	let frame;
	try {
		const media = readDOMProperty(video, "srcObject");
		const presentation = readOptionalDOMProperty(video, "webkitPresentationMode");
		if (presentation && presentation !== "inline" || !media && !readDOMProperty(video, "paused") || media && (typeof MediaStream !== "function" || typeof VideoFrame !== "function" || !(media instanceof MediaStream) || !readDOMProperty(media, "active")) || readDOMProperty(video, "seeking") || readDOMProperty(video, "poster") || readDOMProperty(video, "controls") || readDOMProperty(video, "readyState") < readDOMProperty(video, "HAVE_CURRENT_DATA")) return;
		const intrinsicWidth = readDOMProperty(video, "videoWidth");
		const intrinsicHeight = readDOMProperty(video, "videoHeight");
		if (!intrinsicWidth || !intrinsicHeight) return;
		if (pixelRatio !== density && (media || !readDOMProperty(video, "currentSrc") || readDOMProperty(video, "textTracks").length)) return;
		const value = readDOMMethod(readDOMMethod(window, "getComputedStyle")(video), "getPropertyValue");
		const geometry = properties.map(value);
		if (pixelRatio === 3) {
			const root = readDOMProperty(video, "parentElement");
			const position = value("position");
			if (!root || value("display") !== "block" || !["static", "absolute"].includes(position) || position === "absolute" && readDOMProperty(video, "offsetParent") !== root || !ordinaryVideoPaint(value) || intrinsicWidth > 2048 || intrinsicHeight > 2048 || intrinsicWidth * intrinsicHeight > 1048576) return;
			const rect = readDOMMethod(video, "getBoundingClientRect")();
			const viewport = readDOMMethod(root, "getBoundingClientRect")();
			if (![
				viewport.left,
				viewport.top,
				viewport.right,
				viewport.bottom
			].every(Number.isInteger) || rect.width <= 0 || rect.height <= 0 || rect.left < viewport.left || rect.top < viewport.top || rect.right > viewport.right || rect.bottom > viewport.bottom || !videoRootPhase(root, viewport, options, video)) return;
			const integerBox = [
				rect.left,
				rect.top,
				rect.right,
				rect.bottom
			].every(Number.isInteger);
			const upsampledContain = integerBox ? void 0 : iPhoneUpsampledContain(geometry, value, rect, viewport, intrinsicWidth, intrinsicHeight);
			if (!integerBox && !upsampledContain) return;
			const bitmap = encodeFrame(video, true);
			if (!bitmap.startsWith("data:image/png;")) return;
			const source = encodeFrame(video);
			candidate.raster = Object.assign({
				source,
				bitmap,
				geometry,
				intrinsicReadback: true
			}, upsampledContain ? { upsampledContain } : {});
			return source;
		}
		const [cssWidth, cssHeight, cssX, cssY, fit, position] = geometry;
		const axes = [
			cssWidth,
			cssHeight,
			cssX,
			cssY
		];
		const alignment = percentages$1.exec(position);
		if (!axes.every((axis) => pixels$2.test(axis)) || !alignment || ![
			"cover",
			"contain",
			"fill",
			"none",
			"scale-down"
		].includes(fit) || value("position") !== "absolute" || value("display") !== "block" || !ordinaryVideoPaint(value) || [
			"top",
			"right",
			"bottom",
			"left"
		].some((side) => ["padding-" + side, "border-" + side + "-width"].some((name) => value(name) !== "0px")) || [
			"top-left",
			"top-right",
			"bottom-left",
			"bottom-right"
		].some((corner) => value(`border-${corner}-radius`) !== "0px")) return;
		const [width, height, x, y] = axes.map((axis) => parseFloat(axis));
		const root = readDOMProperty(video, "parentElement");
		if (!root || readDOMProperty(video, "offsetParent") !== root) return;
		const rect = readDOMMethod(video, "getBoundingClientRect")();
		const viewport = readDOMMethod(root, "getBoundingClientRect")();
		const { left, top } = rect;
		if (width <= 0 || height <= 0 || width * pixelRatio > 2048 || height * pixelRatio > 2048 || width * height * pixelRatio * pixelRatio > 1048576 || !nativeCrop && [
			width,
			height,
			x,
			y
		].every(Number.isInteger) || ![
			width,
			height,
			left,
			top
		].every((axis) => Number.isInteger(axis * pixelRatio)) || rect.width !== width || rect.height !== height || left - viewport.left !== x || top - viewport.top !== y) return;
		if (nativeCrop && (![
			viewport.left,
			viewport.top,
			viewport.width,
			viewport.height,
			x,
			y
		].every(Number.isInteger) || x < 0 || y < 0 || x + width > viewport.width || y + height > viewport.height || !videoRootPhase(root, viewport, options, video))) return;
		let phase;
		if (![x, y].every((axis) => Number.isInteger(axis * density))) {
			if (x < 0 || y < 0 || x + width > viewport.width || y + height > viewport.height) return;
			phase = videoRootPhase(root, viewport, options);
			if (!phase) return;
		}
		const horizontalAlignment = Number(alignment[1]) / 100;
		const verticalAlignment = Number(alignment[2]) / 100;
		if (![horizontalAlignment, verticalAlignment].every(Number.isFinite)) return;
		const keepIntrinsicSize = fit === "none" || fit === "scale-down" && intrinsicWidth <= width && intrinsicHeight <= height;
		let fitWidth = keepIntrinsicSize ? intrinsicWidth : width;
		let fitHeight = keepIntrinsicSize ? intrinsicHeight : height;
		if (!keepIntrinsicSize && fit !== "fill") {
			if (width * intrinsicHeight > height * intrinsicWidth === (fit === "cover")) fitHeight = layoutUnit(width * intrinsicHeight / intrinsicWidth);
			else fitWidth = layoutUnit(height * intrinsicWidth / intrinsicHeight);
		}
		const fitOffsetX = (width - fitWidth) * horizontalAlignment;
		const fitOffsetY = (height - fitHeight) * verticalAlignment;
		const offsetX = layoutUnit(fitOffsetX);
		const offsetY = layoutUnit(fitOffsetY);
		const snapX = Math.round(offsetX);
		const snapY = Math.round(offsetY);
		const snapWidth = Math.round(offsetX + fitWidth) - snapX;
		const snapHeight = Math.round(offsetY + fitHeight) - snapY;
		if (snapWidth <= 0 || snapHeight <= 0) return;
		const canvas = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(canvas, "width", width * pixelRatio);
		writeDOMProperty(canvas, "height", height * pixelRatio);
		const ctx = readDOMMethod(canvas, "getContext")("2d", { willReadFrequently: true });
		if (!ctx) return;
		if (media) frame = new VideoFrame(video, { timestamp: 0 });
		const image = frame || video;
		ctx.scale(pixelRatio, pixelRatio);
		ctx.drawImage(image, snapX, snapY, snapWidth, snapHeight);
		const bitmap = readDOMMethod(canvas, "toDataURL")();
		if (!bitmap.startsWith("data:image/png;")) return;
		const source = encodeFrame(image);
		candidate.raster = Object.assign({
			source,
			bitmap,
			geometry,
			phase
		}, nativeCrop ? { nativeCrop: true } : {});
		return source;
	} catch (_a) {} finally {
		frame === null || frame === void 0 || frame.close();
	}
}
function takeVideoRaster(options) {
	var _a;
	const raster = (_a = candidates.get(options)) === null || _a === void 0 ? void 0 : _a.raster;
	candidates.delete(options);
	return raster;
}
function matchVideoRaster(root, raster) {
	const image = root.firstElementChild;
	if (root.childElementCount === 1 && (image === null || image === void 0 ? void 0 : image.localName) === "img" && image.getAttribute("src") === raster.source && ordinaryVideoPaint((name) => image.style.getPropertyValue(name)) && properties.every((name, index) => image.style.getPropertyValue(name) === raster.geometry[index])) return image;
}
// node_modules/html-to-image/es/clone-scroll-native.js
var emptyPseudo = (style) => !readDOMProperty(style, "content") || readDOMProperty(style, "content") === "none" || readDOMProperty(style, "content") === "normal" || readDOMProperty(style, "display") === "none";
function existingSnapTarget(original, clone, task, x, y, descendants) {
	var _a, _b, _c, _d, _e, _f;
	const options = task.options;
	if (options.onClone || options.onCloneNode || options.filter || ((_a = options.exclude) === null || _a === void 0 ? void 0 : _a.length) || options.includeStyleProperties != null || options.stylePropertiesForNode || ((_b = options.plugins) === null || _b === void 0 ? void 0 : _b.some((plugin) => plugin.transformClone)) || Object.keys(options.style || {}).length || options.width != null || options.height != null || ![x, y].every((value) => Number.isInteger(value) && value >= 0)) return;
	const parent = (_c = Object.getOwnPropertyDescriptor(Node.prototype, "parentElement")) === null || _c === void 0 ? void 0 : _c.get;
	const getRoot = (_d = Object.getOwnPropertyDescriptor(Node.prototype, "getRootNode")) === null || _d === void 0 ? void 0 : _d.value;
	const getRects = (_e = Object.getOwnPropertyDescriptor(Element.prototype, "getClientRects")) === null || _e === void 0 ? void 0 : _e.value;
	const getRect = (_f = Object.getOwnPropertyDescriptor(Element.prototype, "getBoundingClientRect")) === null || _f === void 0 ? void 0 : _f.value;
	if (!parent || typeof getRoot !== "function" || typeof getRects !== "function" || typeof getRect !== "function") return;
	const box = (node) => {
		const rect = Reflect.apply(getRect, node, []);
		return {
			left: readDOMProperty(rect, "left"),
			top: readDOMProperty(rect, "top"),
			width: readDOMProperty(rect, "width"),
			height: readDOMProperty(rect, "height")
		};
	};
	const elementValue = (node, name) => {
		var _a;
		const getter = (_a = Object.getOwnPropertyDescriptor(Element.prototype, name)) === null || _a === void 0 ? void 0 : _a.get;
		return getter ? Reflect.apply(getter, node, []) : void 0;
	};
	const owner = readDOMProperty(original, "ownerDocument");
	const view = readDOMProperty(owner, "defaultView") || window;
	const computed = (node) => readDOMMethod(view, "getComputedStyle")(node);
	const value = (style, name) => readDOMMethod(style, "getPropertyValue")(name);
	let ancestor = original;
	while (ancestor) {
		if (elementValue(ancestor, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || elementValue(ancestor, "assignedSlot") !== null || Reflect.apply(getRoot, ancestor, []) !== owner) return;
		const style = computed(ancestor);
		if ([
			"transform",
			"scale",
			"rotate",
			"translate",
			"perspective",
			"offset-path"
		].some((name) => !["", "none"].includes(value(style, name))) || ![
			"",
			"normal",
			"1"
		].includes(value(style, "zoom"))) return;
		ancestor = Reflect.apply(parent, ancestor, []);
	}
	const sourceStyle = computed(original);
	if (![
		"block",
		"flow-root",
		"flex",
		"inline-flex"
	].includes(value(sourceStyle, "display")) || value(sourceStyle, "writing-mode") !== "horizontal-tb" || value(sourceStyle, "direction") !== "ltr" || value(sourceStyle, "content-visibility") !== "visible" || readDOMProperty(Reflect.apply(getRects, original, []), "length") !== 1) return;
	const viewport = box(original);
	const width = elementValue(original, "clientWidth");
	const height = elementValue(original, "clientHeight");
	const leftBorder = parseFloat(value(sourceStyle, "border-left-width"));
	const topBorder = parseFloat(value(sourceStyle, "border-top-width"));
	if (![
		viewport.left,
		viewport.top,
		viewport.width,
		viewport.height,
		width,
		height,
		leftBorder,
		topBorder
	].every(Number.isInteger) || width <= 0 || height <= 0 || elementValue(original, "clientLeft") !== leftBorder || elementValue(original, "clientTop") !== topBorder) return;
	const children = copyDOMCollection(elementValue(clone, "children"));
	const classes = new Set(copyDOMCollection(elementValue(clone, "classList")));
	const privateClasses = children.filter((child) => elementValue(child, "localName") === "style" && !task.getCloneSource(child)).map((sheet) => {
		var _a;
		return (_a = /^\.([a-z0-9]+)::before\{/i.exec(readDOMProperty(sheet, "textContent") || "")) === null || _a === void 0 ? void 0 : _a[1];
	}).filter((name) => name && classes.has(name));
	const privateClass = privateClasses.length === 1 ? privateClasses[0] : void 0;
	if (!privateClass) return;
	const ownerSelector = `.${CSS.escape(privateClass)}`;
	const qualifiedPath = (node) => {
		const parts = [];
		let current = node;
		while (current && current !== clone) {
			const ancestor = Reflect.apply(parent, current, []);
			const name = elementValue(current, "localName");
			if (!ancestor || elementValue(current, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || name === "style") return;
			const siblings = copyDOMCollection(elementValue(ancestor, "children"));
			const index = siblings.slice(0, siblings.indexOf(current) + 1).filter((sibling) => elementValue(sibling, "namespaceURI") === elementValue(current, "namespaceURI") && elementValue(sibling, "localName") === name).length;
			if (!index) return;
			parts.unshift(`*|${CSS.escape(name)}:nth-of-type(${index})`);
			current = ancestor;
		}
		return current === clone ? [ownerSelector, ...parts].join(" > ") : void 0;
	};
	const retire = [];
	for (let index = 0; index < descendants.length; index += 1) {
		const node = descendants[index];
		const source = task.getCloneSource(node);
		if (!source || !readDOMProperty(node, "style")) continue;
		const selectors = [];
		const align = task.getInheritedStyleValue(source, "scroll-snap-align");
		if (align && align !== "none") selectors.push("");
		if (copyDOMCollection(elementValue(node, "children")).some((child) => elementValue(child, "localName") === "style")) {
			const sourceView = readDOMProperty(readDOMProperty(source, "ownerDocument"), "defaultView") || window;
			["before", "after"].forEach((name) => {
				const pseudo = readDOMMethod(sourceView, "getComputedStyle")(source, `::${name}`);
				if (!emptyPseudo(pseudo) && !["", "none"].includes(readDOMProperty(pseudo, "scrollSnapAlign"))) selectors.push(`::${name}`);
			});
		}
		if (!selectors.length) continue;
		const path = qualifiedPath(node);
		if (!path) return;
		retire.push({
			node,
			rules: selectors.map((suffix) => ({
				suffix,
				text: `${path}${suffix}{scroll-snap-align:none!important;}`
			}))
		});
	}
	for (let index = 0; index < children.length; index += 1) {
		const target = children[index];
		const source = task.getCloneSource(target);
		if (!source || Reflect.apply(parent, source, []) !== original) continue;
		const name = elementValue(source, "localName");
		if (elementValue(source, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || elementValue(source, "assignedSlot") !== null || /^(html|body|fieldset|legend|button|details|summary|img|canvas|video|audio|iframe|embed|object|input|select|textarea)$/.test(name)) continue;
		const style = computed(source);
		const copyStyle = readDOMProperty(target, "style");
		if (!["block", "inline-block"].includes(value(style, "display")) || !["static", "relative"].includes(value(style, "position")) || value(style, "float") !== "none" || value(style, "content-visibility") !== "visible" || [
			"transform",
			"scale",
			"rotate",
			"translate",
			"perspective",
			"offset-path"
		].some((property) => !["", "none"].includes(value(style, property))) || ![
			"",
			"normal",
			"1"
		].includes(value(style, "zoom")) || [
			"display",
			"position",
			"width",
			"height",
			"box-sizing",
			"top",
			"left",
			"right",
			"bottom",
			"transform",
			"scale",
			"translate",
			"rotate",
			"margin-top",
			"margin-right",
			"margin-bottom",
			"margin-left",
			"padding-top",
			"padding-right",
			"padding-bottom",
			"padding-left",
			"border-top-width",
			"border-right-width",
			"border-bottom-width",
			"border-left-width"
		].some((property) => value(copyStyle, property) !== value(style, property)) || readDOMProperty(Reflect.apply(getRects, source, []), "length") !== 1) continue;
		const rect = box(source);
		if (![
			rect.left,
			rect.top,
			rect.width,
			rect.height
		].every(Number.isInteger) || rect.width <= 0 || rect.height <= 0) continue;
		const sourceLeft = rect.left - viewport.left - leftBorder + x;
		const sourceTop = rect.top - viewport.top - topBorder + y;
		const left = sourceLeft - x;
		const top = sourceTop - y;
		const selector = qualifiedPath(target);
		if (!selector) continue;
		return {
			target,
			ownerSelector,
			retire: retire.flatMap(({ node, rules }) => rules.filter(({ suffix }) => node !== target || suffix).map(({ text }) => text)).join(""),
			selector,
			left,
			top,
			right: width - rect.width - left,
			bottom: height - rect.height - top
		};
	}
}
function cloneNativeScroll(original, clone, task, x, y) {
	const style = readDOMProperty(clone, "style");
	const descendants = copyDOMCollection(readDOMMethod(clone, "querySelectorAll")("*"));
	const position = readDOMProperty(style, "position");
	const transform = readDOMProperty(style, "transform");
	const hasOwnPositioning = position && position !== "static" || transform && transform !== "none";
	const containsPositionedBox = hasOwnPositioning || descendants.some((child) => readOptionalDOMProperty(task.getCloneSource(child), "offsetParent") === original);
	const owner = readDOMProperty(original, "ownerDocument");
	const view = readDOMProperty(owner, "defaultView") || window;
	const before = readDOMMethod(view, "getComputedStyle")(original, "::before");
	const after = containsPositionedBox ? readDOMMethod(view, "getComputedStyle")(original, "::after") : void 0;
	const pseudo = emptyPseudo(before) ? "before" : after && emptyPseudo(after) ? "after" : void 0;
	const occupiedAfter = !pseudo ? after || readDOMMethod(view, "getComputedStyle")(original, "::after") : void 0;
	const existing = !pseudo && !emptyPseudo(before) && occupiedAfter && !emptyPseudo(occupiedAfter) ? existingSnapTarget(original, clone, task, x, y, descendants) : void 0;
	if (!pseudo && !existing || !containsPositionedBox && (!["block", "flow-root"].includes(readDOMProperty(style, "display")) || readDOMProperty(style, "writingMode") !== "horizontal-tb" || y < 0)) return false;
	if (!existing) descendants.forEach((child) => {
		const source = task.getCloneSource(child);
		if (!source || !readDOMProperty(child, "style")) return;
		const align = task.getInheritedStyleValue(source, "scroll-snap-align");
		if (align && align !== "none") readDOMMethod(readDOMProperty(child, "style"), "setProperty")("scroll-snap-align", "none", "important");
		if (!copyDOMCollection(readDOMProperty(child, "children")).some((node) => readDOMProperty(node, "tagName") === "STYLE")) return;
		const sourceView = readDOMProperty(readDOMProperty(source, "ownerDocument"), "defaultView") || window;
		["before", "after"].forEach((name) => {
			const value = readDOMMethod(sourceView, "getComputedStyle")(source, `::${name}`);
			if (!emptyPseudo(value) && readDOMProperty(value, "scrollSnapAlign") !== "none") {
				const id = uuid();
				readDOMMethod(readDOMProperty(child, "classList"), "add")(id);
				task.addClonedStyle(`.${id}::${name}{scroll-snap-align:none!important;}`);
			}
		});
	});
	if (existing) {
		const competing = [["before", before], ["after", occupiedAfter]].filter(([, value]) => !["", "none"].includes(readDOMProperty(value, "scrollSnapAlign")));
		if (competing.length) task.addClonedStyle(competing.map(([name]) => `${existing.ownerSelector}::${name}{scroll-snap-align:none!important;}`).join(""), existing.ownerSelector);
		const declarations = [
			["scroll-snap-align", "start start"],
			["scroll-margin-left", `${existing.left}px`],
			["scroll-margin-right", `${existing.right}px`],
			["scroll-margin-top", `${existing.top}px`],
			["scroll-margin-bottom", `${existing.bottom}px`]
		].map(([name, value]) => `${name}:${value}!important;`).join("");
		task.addClonedStyle(existing.retire + `${existing.selector}{${declarations}}${existing.ownerSelector}{scroll-snap-type:both mandatory!important;scroll-padding:0px!important;scroll-behavior:auto!important;overflow-anchor:none!important;}`, existing.ownerSelector);
		return true;
	}
	const id = uuid();
	readDOMMethod(readDOMProperty(clone, "classList"), "add")(id);
	const number = (name) => parseFloat(task.getInheritedStyleValue(original, name)) || 0;
	const gutterLeft = readDOMProperty(original, "clientLeft") - Math.round(number("border-left-width"));
	const gutterRight = readDOMProperty(original, "offsetWidth") - readDOMProperty(original, "clientWidth") - readDOMProperty(original, "clientLeft") - Math.round(number("border-right-width"));
	const gutterTop = readDOMProperty(original, "clientTop") - Math.round(number("border-top-width"));
	const gutterBottom = readDOMProperty(original, "offsetHeight") - readDOMProperty(original, "clientHeight") - readDOMProperty(original, "clientTop") - Math.round(number("border-bottom-width"));
	const horizontal = readDOMProperty(style, "writingMode") === "horizontal-tb";
	const xFromEnd = horizontal ? readDOMProperty(style, "direction") === "rtl" : readDOMProperty(style, "writingMode").endsWith("-rl");
	const yFromEnd = !horizontal && readDOMProperty(style, "direction") === "rtl";
	const originX = xFromEnd ? -gutterRight : gutterLeft;
	const originY = yFromEnd ? -gutterBottom : gutterTop;
	let declarations;
	if (pseudo === "before" && !hasOwnPositioning && horizontal && !xFromEnd && x >= 0 && y >= 0 && ["block", "flow-root"].includes(readDOMProperty(style, "display")) && original === readDOMProperty(owner, "body") && readDOMProperty(owner, "scrollingElement") === readDOMProperty(owner, "documentElement")) {
		const left = number("padding-left") + originX - x;
		const right = number("padding-right") + x - originX;
		const top = number("padding-top") + originY - y;
		declarations = `position:relative!important;display:block!important;float:none!important;width:100%!important;height:0!important;margin:0!important;scroll-margin-left:${left}px!important;scroll-margin-right:${right}px!important;scroll-margin-top:${top}px!important;scroll-margin-bottom:${readDOMProperty(original, "clientHeight") - top}px!important;`;
	} else if (containsPositionedBox) declarations = `position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;margin:0!important;scroll-margin-left:${originX - x}px!important;scroll-margin-right:${x - originX}px!important;scroll-margin-top:${originY - y}px!important;scroll-margin-bottom:${y - originY}px!important;`;
	else {
		const left = number("padding-left");
		const right = number("padding-right");
		const top = number("padding-top");
		declarations = `display:block!important;float:left!important;width:100%!important;height:1px!important;margin:0 -100% -1px 0!important;overflow:hidden!important;scroll-margin-left:${left + originX - x}px!important;scroll-margin-right:${x + right - originX}px!important;scroll-margin-top:${top - y}px!important;scroll-margin-bottom:${y + readDOMProperty(original, "clientHeight") - top - 1}px!important;`;
	}
	task.addClonedStyle(`.${id}::${pseudo}{all:initial!important;content:""!important;scroll-snap-align:start start!important;${declarations}}`);
	readDOMMethod(style, "setProperty")("scroll-snap-type", "both mandatory", "important");
	readDOMMethod(style, "setProperty")("scroll-padding", "0px", "important");
	readDOMMethod(style, "setProperty")("scroll-behavior", "auto", "important");
	readDOMMethod(style, "setProperty")("overflow-anchor", "none", "important");
	return true;
}
// node_modules/html-to-image/es/clone-scroll.js
function cloneScrollState(nativeNode, clonedNode, options, scrollLeft = readDOMProperty(nativeNode, "scrollLeft"), scrollTop = readDOMProperty(nativeNode, "scrollTop")) {
	if (!scrollLeft && !scrollTop) return;
	const children = copyDOMCollection(readDOMProperty(clonedNode, "children"));
	const hasDirectText = copyDOMCollection(readDOMProperty(clonedNode, "childNodes")).some((child) => {
		var _a;
		return readDOMProperty(child, "nodeType") === Node.TEXT_NODE && ((_a = readDOMProperty(child, "textContent")) === null || _a === void 0 ? void 0 : _a.trim());
	});
	const hasInline = children.some((child) => readDOMProperty(readDOMProperty(child, "style"), "display").startsWith("inline"));
	const task = getTask(options);
	const descendants = copyDOMCollection(readDOMMethod(clonedNode, "querySelectorAll")("*"));
	const positioned = descendants.filter((child) => ["fixed", "absolute"].includes(readOptionalDOMProperty(readDOMProperty(child, "style"), "position")));
	const fixed = positioned.filter((child) => readDOMProperty(readDOMProperty(child, "style"), "position") === "fixed");
	const original = (task === null || task === void 0 ? void 0 : task.getCloneSource(clonedNode)) || nativeNode;
	const hasSticky = descendants.some((child) => readOptionalDOMProperty(readDOMProperty(child, "style"), "position") === "sticky");
	const hasExternalAbsolute = positioned.some((element) => {
		if (readDOMProperty(readDOMProperty(element, "style"), "position") !== "absolute") return false;
		const anchor = readOptionalDOMProperty(task === null || task === void 0 ? void 0 : task.getCloneSource(element), "offsetParent");
		return !anchor || !(task === null || task === void 0 ? void 0 : task.hasClonedSource(anchor));
	});
	if (task && original === nativeNode && !hasExternalAbsolute && cloneNativeScroll(nativeNode, clonedNode, task, scrollLeft, scrollTop)) return;
	const shiftMargins = (element, left, top) => {
		const style = readDOMProperty(element, "style");
		[
			["margin-left", -left],
			["margin-right", left],
			["margin-top", -top],
			["margin-bottom", top]
		].forEach(([property, delta]) => {
			if (!delta) return;
			const value = readDOMMethod(style, "getPropertyValue")(property) || "0px";
			readDOMMethod(style, "setProperty")(property, `calc(${value} ${delta < 0 ? "-" : "+"} ${Math.abs(delta)}px)`, "important");
		});
	};
	const shiftPositioned = (element) => {
		if (readOptionalDOMProperty(task === null || task === void 0 ? void 0 : task.getCloneSource(element), "offsetParent") !== original) return;
		const style = readDOMProperty(element, "style");
		const shift = (start, end, amount) => {
			if (!amount) return;
			const value = readDOMMethod(style, "getPropertyValue")(start);
			const opposite = readDOMMethod(style, "getPropertyValue")(end);
			if (value && value !== "auto") {
				readDOMMethod(style, "setProperty")(start, `calc(${value} - ${amount}px)`, "important");
				readDOMMethod(style, "setProperty")(end, "auto", "important");
			} else if (opposite && opposite !== "auto") readDOMMethod(style, "setProperty")(end, `calc(${opposite} + ${amount}px)`, "important");
		};
		shift("left", "right", scrollLeft);
		shift("top", "bottom", scrollTop);
	};
	if (task && positioned.length && !hasDirectText && ["flex", "inline-flex"].includes(readDOMProperty(readDOMProperty(clonedNode, "style"), "display")) && readDOMProperty(readDOMProperty(clonedNode, "style"), "writingMode") === "horizontal-tb" && !hasSticky && children.every((child) => {
		const style = readDOMProperty(child, "style");
		return readDOMProperty(style, "display") !== "contents" && (!scrollLeft || readDOMProperty(style, "marginLeft") !== "auto" && readDOMProperty(style, "marginRight") !== "auto") && (!scrollTop || readDOMProperty(style, "marginTop") !== "auto" && readDOMProperty(style, "marginBottom") !== "auto");
	})) {
		children.forEach((child) => {
			const style = readDOMProperty(child, "style");
			if (["fixed", "absolute"].includes(readDOMProperty(style, "position"))) return;
			shiftMargins(child, scrollLeft, scrollTop);
		});
		positioned.forEach(shiftPositioned);
		writeDOMProperty(readDOMProperty(clonedNode, "style"), "overflow", "hidden");
		return;
	}
	const canShiftBlockX = !scrollLeft || !hasDirectText && !hasInline && !hasSticky && children.every((child) => {
		const style = readDOMProperty(child, "style");
		if (readDOMProperty(child, "tagName") === "STYLE" && !readDOMProperty(style, "display")) return true;
		return ["fixed", "absolute"].includes(readDOMProperty(style, "position")) || [
			"block",
			"flow-root",
			"flex",
			"grid",
			"table",
			"none"
		].includes(readDOMProperty(style, "display")) && (!readDOMProperty(style, "cssFloat") || readDOMProperty(style, "cssFloat") === "none") && readDOMProperty(style, "marginLeft") !== "auto" && readDOMProperty(style, "marginRight") !== "auto";
	});
	if (task && (hasDirectText || hasInline || positioned.length) && canShiftBlockX && !hasExternalAbsolute && scrollTop >= 0 && readDOMProperty(readDOMProperty(clonedNode, "style"), "display") === "block" && readDOMProperty(readDOMProperty(clonedNode, "style"), "writingMode") === "horizontal-tb") {
		const view = readDOMProperty(readDOMProperty(original, "ownerDocument"), "defaultView") || window;
		const before = readDOMMethod(view, "getComputedStyle")(original, "::before");
		const after = scrollLeft ? readDOMMethod(view, "getComputedStyle")(original, "::after") : void 0;
		const empty = (style) => !readDOMProperty(style, "content") || readDOMProperty(style, "content") === "none" || readDOMProperty(style, "content") === "normal" || readDOMProperty(style, "display") === "none";
		const supported = (style) => empty(style) || [
			"block",
			"flow-root",
			"flex",
			"grid"
		].includes(readDOMProperty(style, "display")) && (!scrollLeft || readDOMProperty(style, "marginLeft") !== "auto" && readDOMProperty(style, "marginRight") !== "auto");
		if (supported(before) && (!after || supported(after))) {
			let beforeDeclarations = "";
			if (scrollTop) {
				const margin = readDOMProperty(before, "marginTop") === "auto" ? "0px" : readDOMProperty(before, "marginTop") || "0px";
				beforeDeclarations = empty(before) ? `all:initial!important;content:""!important;display:block!important;height:1px!important;margin:${-scrollTop - 1}px 0 0!important;overflow:hidden!important;` : `margin-top:calc(${margin} - ${scrollTop}px)!important;`;
			}
			const pseudoX = (style) => scrollLeft && !empty(style) ? `margin-left:calc(${readDOMProperty(style, "marginLeft") || "0px"} - ${scrollLeft}px)!important;margin-right:calc(${readDOMProperty(style, "marginRight") || "0px"} + ${scrollLeft}px)!important;` : "";
			beforeDeclarations += pseudoX(before);
			const afterDeclarations = after ? pseudoX(after) : "";
			if (beforeDeclarations || afterDeclarations) {
				const className = uuid();
				readDOMMethod(readDOMProperty(clonedNode, "classList"), "add")(className);
				if (beforeDeclarations) task.addClonedStyle(`.${className}::before { ${beforeDeclarations} }`);
				if (afterDeclarations) task.addClonedStyle(`.${className}::after { ${afterDeclarations} }`);
			}
			if (scrollLeft) children.forEach((child) => {
				const element = child;
				if (!["fixed", "absolute"].includes(readDOMProperty(readDOMProperty(element, "style"), "position"))) shiftMargins(element, scrollLeft, 0);
			});
			positioned.forEach(shiftPositioned);
			writeDOMProperty(readDOMProperty(clonedNode, "style"), "overflow", "hidden");
			return;
		}
	}
	if (scrollLeft === 0 && scrollTop > 0 && readDOMProperty(readDOMProperty(clonedNode, "style"), "display") === "block" && !hasDirectText && children.some((child) => readDOMProperty(readDOMProperty(child, "style"), "position") === "sticky") && children.every((child) => {
		const childStyle = readDOMProperty(child, "style");
		const display = readDOMProperty(childStyle, "display");
		const position = readDOMProperty(childStyle, "position");
		return !display.startsWith("inline") && display !== "contents" && position !== "absolute";
	})) {
		const firstFlowChild = children.find((child) => {
			const style = readDOMProperty(child, "style");
			return readDOMProperty(style, "display") !== "none" && readDOMProperty(style, "position") !== "fixed";
		});
		const margin = firstFlowChild && readDOMProperty(readDOMProperty(firstFlowChild, "style"), "marginTop") || "0px";
		if (firstFlowChild && margin !== "auto") {
			writeDOMProperty(readDOMProperty(firstFlowChild, "style"), "marginTop", `calc(${margin} - ${scrollTop}px)`);
			fixed.forEach(shiftPositioned);
			writeDOMProperty(readDOMProperty(clonedNode, "style"), "overflow", "hidden");
			return;
		}
	}
	const isSupportedSticky = (child, index) => {
		const style = readDOMProperty(child, "style");
		return index === 0 && scrollLeft === 0 && readDOMProperty(style, "position") === "sticky" && parseFloat(readDOMProperty(style, "top")) === 0 && (!readDOMProperty(style, "bottom") || readDOMProperty(style, "bottom") === "auto");
	};
	const hasUnsupportedPosition = children.some((child, index) => {
		const style = readDOMProperty(child, "style");
		return readDOMProperty(style, "position") === "sticky" && !isSupportedSticky(child, index) || readDOMProperty(style, "display") === "inline";
	});
	if (hasDirectText || hasUnsupportedPosition) return;
	const x = -scrollLeft;
	const y = -scrollTop;
	children.forEach((child, index) => {
		const element = child;
		if (readDOMProperty(readDOMProperty(element, "style"), "position") === "fixed") {
			shiftPositioned(element);
			if (!readDOMProperty(readDOMProperty(element, "style"), "zIndex") || readDOMProperty(readDOMProperty(element, "style"), "zIndex") === "auto") writeDOMProperty(readDOMProperty(element, "style"), "zIndex", "1");
			return;
		}
		if (isSupportedSticky(child, index)) {
			if (!readDOMProperty(readDOMProperty(element, "style"), "zIndex") || readDOMProperty(readDOMProperty(element, "style"), "zIndex") === "auto") writeDOMProperty(readDOMProperty(element, "style"), "zIndex", "1");
			return;
		}
		const transform = readDOMProperty(readDOMProperty(element, "style"), "transform");
		writeDOMProperty(readDOMProperty(element, "style"), "transform", `translate(${x}px, ${y}px) ${transform && transform !== "none" ? transform : ""}`.trim());
	});
	writeDOMProperty(readDOMProperty(clonedNode, "style"), "overflow", "hidden");
}
// node_modules/html-to-image/es/document-viewport.js
function setOverflow(style, x, y) {
	const remove = readDOMMethod(style, "removeProperty");
	remove("overflow-inline");
	remove("overflow-block");
	const set = readDOMMethod(style, "setProperty");
	set("overflow-x", x, "important");
	set("overflow-y", y, "important");
}
function viewportOverflow(value) {
	return value === "visible" ? "auto" : value === "clip" ? "hidden" : value;
}
function prepareDocumentViewport(source, options) {
	var _a, _b;
	if (options.includeStyleProperties || options.stylePropertiesForNode) return;
	const owner = readDOMProperty(source, "ownerDocument");
	if (source !== readDOMProperty(owner, "documentElement") || source !== readDOMProperty(owner, "scrollingElement") || readDOMProperty(owner, "compatMode") !== "CSS1Compat") return;
	const view = readDOMProperty(owner, "defaultView");
	const body = readDOMProperty(owner, "body");
	if (!view || !body || readDOMProperty(body, "parentElement") !== source) return;
	const width = readDOMProperty(view, "innerWidth");
	const height = readDOMProperty(view, "innerHeight");
	if (options.width != null && options.width !== width || options.height != null && options.height !== height) return;
	const computed = readDOMMethod(view, "getComputedStyle");
	const rootValue = readDOMMethod(computed(source), "getPropertyValue");
	const bodyValue = readDOMMethod(computed(body), "getPropertyValue");
	const direction = rootValue("direction");
	const clientWidth = readDOMProperty(source, "clientWidth");
	const clientHeight = readDOMProperty(source, "clientHeight");
	const rootX = rootValue("overflow-x");
	const rootY = rootValue("overflow-y");
	const gutter = rootValue("scrollbar-gutter");
	const stable = gutter.includes("stable");
	const contentWidth = parseFloat(rootValue("width"));
	const overflowFromBody = rootX === "visible" && rootY === "visible";
	const bodyX = bodyValue("overflow-x");
	const bodyY = bodyValue("overflow-y");
	const bodyNeedsReset = overflowFromBody && (bodyX !== "visible" || bodyY !== "visible");
	const untransformed = (value) => [
		"transform",
		"translate",
		"rotate",
		"scale"
	].every((name) => ["", "none"].includes(value(name)));
	if (rootValue("display") !== "block" || bodyValue("display") !== "block" || rootValue("writing-mode") !== "horizontal-tb" || rootValue("contain") !== "none" || bodyValue("contain") !== "none" || rootValue("background-image") !== "none" || bodyValue("background-image") !== "none" || !untransformed(rootValue) || ![
		"",
		"normal",
		"1"
	].includes(rootValue("zoom")) || [
		"margin",
		"padding",
		"border-width",
		"border-radius"
	].some((name) => rootValue(name) !== "0px")) return;
	const scrollHeight = readDOMProperty(source, "scrollHeight");
	const scrollWidth = readDOMProperty(source, "scrollWidth");
	const scrollX = readDOMProperty(view, "scrollX");
	const scrollY = readDOMProperty(view, "scrollY");
	const rootBox = readDOMMethod(source, "getBoundingClientRect")();
	const initialLeft = readDOMProperty(rootBox, "left") + scrollX;
	const initialTop = readDOMProperty(rootBox, "top") + scrollY;
	const documentHeight = parseFloat(rootValue("height"));
	const topLevel = readDOMProperty(view, "top") === view;
	const rtl = direction === "rtl";
	const authorChangesClone = Boolean(options.onClone || options.onCloneNode || ((_a = options.plugins) === null || _a === void 0 ? void 0 : _a.some(({ transformClone }) => transformClone)) || Object.keys(options.style || {}).length || options.backgroundColor);
	const navigator = readDOMProperty(view, "navigator");
	const userAgent = readDOMProperty(navigator, "userAgent");
	const visualViewport = readDOMProperty(view, "visualViewport");
	const staticRoot = rootValue("position") === "static" && [
		"top",
		"right",
		"bottom",
		"left"
	].every((name) => rootValue(name) === "auto");
	const noHorizontalRange = height === clientHeight && scrollWidth === clientWidth && scrollX === 0;
	const noVerticalRange = width === clientWidth && scrollHeight === clientHeight && scrollY === 0;
	const hasHorizontalScrollbar = height > clientHeight && scrollWidth > clientWidth;
	const macWebKitClassicViewport = topLevel && stable && initialLeft === 0 && contentWidth === clientWidth && (width > clientWidth && scrollHeight > clientHeight && (noHorizontalRange || hasHorizontalScrollbar) || noVerticalRange && hasHorizontalScrollbar) && visualViewport && readDOMProperty(visualViewport, "scale") === 1 && readDOMProperty(visualViewport, "offsetLeft") === 0 && readDOMProperty(visualViewport, "offsetTop") === 0 && readDOMProperty(navigator, "platform").startsWith("Mac") && readDOMProperty(navigator, "maxTouchPoints") === 0 && supportedSafari272(userAgent, readDOMProperty(navigator, "vendor"));
	const macWebKitBothEdges = macWebKitClassicViewport && gutter === "stable both-edges" && width > clientWidth && (width - clientWidth) % 2 === 0;
	const trailingLeft = macWebKitBothEdges ? (width - clientWidth) / 2 : initialLeft;
	const trailingScrollbar = (macWebKitBothEdges || (topLevel ? rtl || stable : stable && !rtl && bodyValue("direction") === "ltr") && /\b(?:HeadlessChrome|Chrome)\/\d+/.test(userAgent)) && !authorChangesClone && (!bodyNeedsReset || gutter === "stable both-edges" && bodyX === "auto" && bodyY === "auto") && staticRoot && [
		contentWidth,
		documentHeight,
		initialLeft,
		scrollX,
		scrollY
	].every(Number.isInteger) && contentWidth > 0 && contentWidth < width && scrollWidth >= clientWidth && scrollHeight >= clientHeight && (rtl ? scrollX <= 0 : scrollX >= 0) && scrollY >= 0 && initialTop === 0 && (gutter === "stable both-edges" ? trailingLeft > 0 && contentWidth + trailingLeft * 2 === width : initialLeft === 0 && (stable ? contentWidth <= clientWidth : contentWidth === clientWidth)) ? {
		rtl,
		topLevel,
		left: trailingLeft,
		inlineSnapInset: macWebKitBothEdges ? 0 : trailingLeft,
		contentWidth,
		documentHeight,
		clientWidth,
		clientHeight,
		scrollWidth,
		scrollHeight,
		scrollX,
		scrollY,
		gutter
	} : void 0;
	if (!trailingScrollbar && (stable && !(stable && !authorChangesClone && initialLeft === 0 && initialTop === 0 && (macWebKitClassicViewport && (gutter === "stable" || noVerticalRange) && staticRoot && (!bodyNeedsReset || bodyX === "auto" && bodyY === "auto") || contentWidth === width && clientWidth === width && clientHeight === height)) || Math.round(contentWidth) !== clientWidth)) return;
	if (!bodyNeedsReset && scrollHeight > clientHeight && Math.round(parseFloat(rootValue("height"))) < scrollHeight) return;
	if (bodyNeedsReset && options.onCloneNode) return;
	const marginRight = parseFloat(bodyValue("margin-right"));
	let bodyMarginRight;
	if (direction === "ltr" && marginRight > 0 && !options.onCloneNode && bodyValue("position") === "static" && untransformed(bodyValue) && [
		"",
		"normal",
		"1"
	].includes(bodyValue("zoom"))) {
		const bodyRight = readDOMProperty(readDOMMethod(body, "getBoundingClientRect")(), "right") + scrollX;
		if (bodyRight <= scrollWidth && Math.round(bodyRight + marginRight) > scrollWidth) bodyMarginRight = scrollWidth - bodyRight;
	}
	const bodyColor = bodyValue("background-color");
	const useBodyColor = rootValue("background-color") === "rgba(0, 0, 0, 0)" && bodyColor !== "rgba(0, 0, 0, 0)" && !options.backgroundColor && !options.onClone && !options.onCloneNode && !((_b = options.plugins) === null || _b === void 0 ? void 0 : _b.some(({ transformClone }) => transformClone)) && !Object.keys(options.style || {}).some((name) => name.startsWith("background"));
	const fixedViewport = direction === "rtl" && width > clientWidth ? {
		left: width - clientWidth,
		width: clientWidth,
		height: clientHeight
	} : void 0;
	return {
		width,
		height,
		overflowX: viewportOverflow(overflowFromBody ? bodyX : rootX),
		overflowY: viewportOverflow(overflowFromBody ? bodyY : rootY),
		bodyNeedsReset,
		bodyMarginRight,
		fixedViewport,
		trailingScrollbar,
		anchorAbsoluteDescendants: (!!fixedViewport || scrollX !== 0 || scrollY !== 0) && staticRoot,
		backgroundColor: useBodyColor ? bodyColor : void 0
	};
}
function normalizeDocumentViewport(copy, viewport) {
	const body = readDOMMethod(copy, "querySelector")("body");
	if (!body || readDOMProperty(body, "parentElement") !== copy) return;
	const rootStyle = readDOMProperty(copy, "style");
	const bodyStyle = readDOMProperty(body, "style");
	setOverflow(rootStyle, viewport.overflowX, viewport.overflowY);
	if (viewport.bodyNeedsReset) setOverflow(bodyStyle, "visible", "visible");
	if (viewport.bodyMarginRight != null) {
		readDOMMethod(bodyStyle, "removeProperty")("margin-right");
		readDOMMethod(bodyStyle, "setProperty")("margin-right", `${viewport.bodyMarginRight}px`, "important");
	}
	if (viewport.backgroundColor) {
		readDOMMethod(rootStyle, "setProperty")("background-color", viewport.backgroundColor, "important");
		readDOMMethod(bodyStyle, "setProperty")("background-color", "transparent", "important");
	}
}
function wrapDocumentViewport(copy, viewport) {
	if (viewport === null || viewport === void 0 ? void 0 : viewport.trailingScrollbar) return wrapTrailingScrollbar(copy, viewport);
	if (!(viewport === null || viewport === void 0 ? void 0 : viewport.fixedViewport)) return copy;
	const { left, width, height } = viewport.fixedViewport;
	const create = readDOMMethod(readDOMProperty(copy, "ownerDocument"), "createElementNS");
	const namespace = "http://www.w3.org/1999/xhtml";
	const fixed = create(namespace, "div");
	const scroll = create(namespace, "div");
	const reset = "all:initial!important;display:block!important;direction:ltr!important;";
	writeDOMProperty(readDOMProperty(fixed, "style"), "cssText", `${reset}position:relative!important;left:${left}px!important;transform:translate(0px,0px)!important;width:${width}px!important;height:${height}px!important;`);
	writeDOMProperty(readDOMProperty(scroll, "style"), "cssText", `${reset}margin-left:${-left}px!important;width:${viewport.width}px!important;height:${viewport.height}px!important;`);
	readDOMMethod(scroll, "appendChild")(copy);
	readDOMMethod(fixed, "appendChild")(scroll);
	return fixed;
}
function wrapTrailingScrollbar(copy, viewport) {
	const measure = viewport.trailingScrollbar;
	const { width, height, overflowX, overflowY } = viewport;
	const { rtl, topLevel, left, inlineSnapInset, contentWidth, documentHeight, clientWidth, clientHeight, scrollWidth, scrollHeight, scrollX, scrollY, gutter, scrollbarClass } = measure;
	const create = readDOMMethod(readDOMProperty(copy, "ownerDocument"), "createElementNS");
	const make = (css) => {
		const node = create("http://www.w3.org/1999/xhtml", "div");
		writeDOMProperty(readDOMProperty(node, "style"), "cssText", css);
		return node;
	};
	const reset = "all:initial!important;display:block!important;direction:ltr!important;";
	const fixed = make(`${reset}position:relative!important;left:${left}px!important;transform:translate(0,0)!important;width:${contentWidth}px!important;height:${clientHeight}px!important;`);
	const backdrop = make(`${reset}position:relative!important;left:${-left}px!important;width:${width}px!important;height:${height}px!important;`);
	const rootStyle = readDOMProperty(copy, "style");
	const read = readDOMMethod(rootStyle, "getPropertyValue");
	const set = readDOMMethod(rootStyle, "setProperty");
	const scrollport = make(`${reset}position:relative!important;width:${width}px!important;height:${height}px!important;scroll-snap-type:both mandatory!important;overflow-anchor:none!important;`);
	const scrollportStyle = readDOMProperty(scrollport, "style");
	const setScrollport = readDOMMethod(scrollportStyle, "setProperty");
	readDOMMethod(topLevel ? readDOMProperty(backdrop, "style") : scrollportStyle, "setProperty")("background-color", read("background-color"), "important");
	setOverflow(scrollportStyle, overflowX, overflowY);
	setScrollport("scrollbar-gutter", gutter, "important");
	["scrollbar-width", "scrollbar-color"].forEach((name) => {
		const value = read(name);
		if (value) setScrollport(name, value, "important");
	});
	if (scrollbarClass) readDOMMethod(readDOMProperty(scrollport, "classList"), "add")(scrollbarClass);
	const right = left + contentWidth + width - clientWidth;
	if (left || right < width) setScrollport("clip-path", `polygon(${left}px 0,${right}px 0,${right}px ${clientHeight}px,100% ${clientHeight}px,100% 100%,0 100%,0 ${clientHeight}px,${left}px ${clientHeight}px)`, "important");
	const layout = make(`${reset}display:flow-root!important;overflow:clip!important;position:relative!important;width:${scrollWidth}px!important;height:${scrollHeight}px!important;`);
	const origin = rtl ? scrollWidth - contentWidth : 0;
	const beyondScrollEnd = Math.max(0, origin + scrollX - (scrollWidth - clientWidth));
	set("position", "relative", "important");
	set("display", "flow-root", "important");
	set("left", `${origin - beyondScrollEnd}px`, "important");
	set("width", `${contentWidth}px`, "important");
	set("height", `${documentHeight}px`, "important");
	set("background-color", "transparent", "important");
	set("scrollbar-gutter", "auto", "important");
	setOverflow(rootStyle, "visible", "visible");
	const anchor = make(`${reset}position:absolute!important;left:${origin + scrollX - inlineSnapInset}px!important;top:${scrollY}px!important;width:1px!important;height:1px!important;scroll-snap-align:start start!important;`);
	readDOMMethod(layout, "appendChild")(copy);
	readDOMMethod(scrollport, "append")(layout, anchor);
	readDOMMethod(backdrop, "appendChild")(scrollport);
	readDOMMethod(fixed, "appendChild")(backdrop);
	return fixed;
}
// node_modules/html-to-image/es/clone-fragments.js
function nodeValue(node, key) {
	var _a;
	const get = (_a = Object.getOwnPropertyDescriptor(Node.prototype, key)) === null || _a === void 0 ? void 0 : _a.get;
	return get ? Reflect.apply(get, node, []) : void 0;
}
function elementValue(node, key) {
	var _a;
	const get = (_a = Object.getOwnPropertyDescriptor(Element.prototype, key)) === null || _a === void 0 ? void 0 : _a.get;
	return get ? Reflect.apply(get, node, []) : void 0;
}
function rootNode(node) {
	var _a;
	const method = (_a = Object.getOwnPropertyDescriptor(Node.prototype, "getRootNode")) === null || _a === void 0 ? void 0 : _a.value;
	return typeof method === "function" ? Reflect.apply(method, node, []) : void 0;
}
/**
* Some engines resolve a fragmented block's height to its first fragment.
* Only reconstruct the proven zero-edge, untransformed horizontal domain;
* otherwise preserve the existing copy. Capture-root dimensions have a
* separate viewport contract and are deliberately outside this correction.
*/
function cloneFragmentedBlockSize(source, copy, sourceStyle, selected, isRoot) {
	var _a;
	if (isRoot) return;
	const height = selected == null || selected.includes("height");
	const blockSize = selected == null || selected.includes("block-size");
	if (!height && !blockSize) return;
	const value = (name) => readDOMMethod(sourceStyle, "getPropertyValue")(name);
	const localName = elementValue(source, "localName");
	if (elementValue(source, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || !localName || /^(html|body|fieldset|legend|button|details|summary|img|canvas|video|audio|iframe|embed|object|input|select|textarea)$/.test(localName) || value("display") !== "block" || value("writing-mode") !== "horizontal-tb" || value("overflow-x") !== "visible" || value("overflow-y") !== "visible" || (value("box-decoration-break") || value("-webkit-box-decoration-break")) !== "slice" || [
		"padding-top",
		"padding-bottom",
		"border-top-width",
		"border-bottom-width"
	].some((name) => parseFloat(value(name)) !== 0)) return;
	const getRects = (_a = Object.getOwnPropertyDescriptor(Element.prototype, "getClientRects")) === null || _a === void 0 ? void 0 : _a.value;
	if (typeof getRects !== "function") return;
	const rects = Reflect.apply(getRects, source, []);
	if (readDOMProperty(rects, "length") < 2) return;
	const width = elementValue(source, "clientWidth");
	if (width == null || width <= 0) return;
	let total = 0;
	for (let i = 0; i < readDOMProperty(rects, "length"); i += 1) {
		const rect = readDOMProperty(rects, i);
		const fragmentHeight = readDOMProperty(rect, "height");
		if (readDOMProperty(rect, "width") !== width || !Number.isFinite(fragmentHeight) || fragmentHeight <= 0) return;
		total += fragmentHeight;
	}
	if (!Number.isFinite(total) || total === parseFloat(value("height"))) return;
	let multiColumn = false;
	let current = source;
	while (current) {
		const root = rootNode(current);
		if (elementValue(current, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || elementValue(current, "assignedSlot") !== null || !root || nodeValue(root, "nodeType") !== Node.DOCUMENT_NODE) return;
		const ownerDocument = nodeValue(current, "ownerDocument");
		if (!ownerDocument) return;
		const style = current === source ? sourceStyle : readDOMMethod(readDOMProperty(ownerDocument, "defaultView") || window, "getComputedStyle")(current);
		const property = (name) => readDOMMethod(style, "getPropertyValue")(name);
		if (current !== source && (!["", "auto"].includes(property("column-count")) || !["", "auto"].includes(property("column-width")))) multiColumn = true;
		if ([
			"transform",
			"scale",
			"rotate",
			"translate",
			"perspective",
			"offset-path"
		].some((name) => !["", "none"].includes(property(name))) || ![
			"",
			"normal",
			"1"
		].includes(property("zoom"))) return;
		current = nodeValue(current, "parentElement") || null;
	}
	if (!multiColumn) return;
	const style = readDOMProperty(copy, "style");
	if (height) readDOMMethod(style, "setProperty")("height", `${total}px`);
	if (blockSize) readDOMMethod(style, "setProperty")("block-size", `${total}px`);
}
// node_modules/html-to-image/es/nested-block-size.js
var sizes = ["height", "block-size"];
var value = (style, name) => readDOMMethod(style, "getPropertyValue")(name);
var number = (style, name) => parseFloat(value(style, name));
var noMargins = {
	positive: 0,
	negative: 0
};
var includeMargin = (margins, margin) => ({
	positive: Math.max(margins.positive, margin),
	negative: Math.min(margins.negative, margin)
});
var textHasLine = (node, parent) => {
	const text = nodeProperty(node, "textContent") || "";
	return /[^\t\n\f\r ]/.test(text) || text !== "" && !["normal", "nowrap"].includes(value(parent, "white-space"));
};
var afterBox = (node, computed) => !["none", "normal"].includes(value(computed(node, "::after"), "content"));
function metric(node, name) {
	return Reflect.apply(Object.getOwnPropertyDescriptor(HTMLElement.prototype, name).get, node, []);
}
function observedEndMargin(source, margins, plan, computed) {
	if (!Number.isInteger(margins.positive) || !Number.isInteger(margins.negative) || Math.max(margins.positive, -margins.negative) <= 3) return false;
	const offsetParent = metric(source, "offsetParent");
	if (!offsetParent) return false;
	const bottom = metric(source, "offsetTop") + metric(source, "offsetHeight");
	let adjoining = margins;
	const outerMargins = [];
	let current = source;
	for (;;) {
		const parent = nodeProperty(current, "parentElement");
		if (!parent || elementProperty(parent, "namespaceURI") !== "http://www.w3.org/1999/xhtml") return false;
		const own = computed(current);
		const ownMargin = number(own, "margin-bottom");
		const parentStyle = computed(parent);
		if (value(own, "position") !== "static" || !Number.isInteger(ownMargin) || !["block", "flow-root"].includes(value(parentStyle, "display")) || value(parentStyle, "writing-mode") !== "horizontal-tb" || ["column-count", "column-width"].some((name) => !["", "auto"].includes(value(parentStyle, name)))) return false;
		if (ownMargin) {
			outerMargins.push(ownMargin);
			adjoining = includeMargin(adjoining, ownMargin);
		}
		for (let next = nodeProperty(current, "nextSibling"); next; next = nodeProperty(next, "nextSibling")) {
			const type = nodeProperty(next, "nodeType");
			if (type === Node.TEXT_NODE && textHasLine(next, parentStyle)) return false;
			if (type !== Node.ELEMENT_NODE) continue;
			const following = next;
			const followingStyle = computed(following);
			const position = value(followingStyle, "position");
			const display = value(followingStyle, "display");
			if (display === "none" || ["absolute", "fixed"].includes(position)) continue;
			if (display !== "block" || position !== "static" || value(followingStyle, "writing-mode") !== "horizontal-tb" || value(followingStyle, "float") !== "none" || value(followingStyle, "clear") !== "none" || elementProperty(following, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || elementProperty(following, "firstElementChild") || !["none", "normal"].includes(value(computed(following, "::before"), "content")) || metric(following, "offsetHeight") === 0) return false;
			const followingMargin = number(followingStyle, "margin-top");
			if (!Number.isInteger(followingMargin)) return false;
			const collapsed = includeMargin(adjoining, followingMargin);
			const gap = collapsed.positive + collapsed.negative;
			if (metric(following, "offsetParent") !== offsetParent || metric(following, "offsetTop") - bottom !== gap) return false;
			outerMargins.push(followingMargin);
			let outside = noMargins;
			for (let i = outerMargins.length - 1; i >= 0; i -= 1) {
				outside = includeMargin(outside, outerMargins[i]);
				if (Math.abs(gap - (outside.positive + outside.negative)) <= 3) return false;
			}
			return true;
		}
		if (plan.roots.has(parent) || value(parentStyle, "display") !== "block" || value(parentStyle, "clear") !== "none" || value(parentStyle, "float") !== "none" || value(parentStyle, "contain") !== "none" || value(parentStyle, "overflow-x") !== "visible" || value(parentStyle, "overflow-y") !== "visible" || [
			"border-bottom-width",
			"padding-bottom",
			"min-height"
		].some((name) => number(parentStyle, name) !== 0) || afterBox(parent, computed) || metric(parent, "offsetParent") !== offsetParent || metric(parent, "offsetTop") + metric(parent, "offsetHeight") !== bottom) return false;
		current = parent;
	}
}
function hasFollowingInlineBox(source, computed) {
	const parent = nodeProperty(source, "parentElement");
	if (!parent) return false;
	const style = computed(parent);
	if (!["block", "flow-root"].includes(value(style, "display"))) return false;
	for (let next = nodeProperty(source, "nextSibling"); next; next = nodeProperty(next, "nextSibling")) {
		const type = nodeProperty(next, "nodeType");
		if (type === Node.TEXT_NODE && textHasLine(next, style)) return true;
		if (type !== Node.ELEMENT_NODE) continue;
		const following = computed(next);
		const display = value(following, "display");
		if (display === "none" || ["absolute", "fixed"].includes(value(following, "position"))) continue;
		return /^inline(?:$|[- ])/.test(display);
	}
	return false;
}
/** A non-generating pseudo inherits the computed size before layout. */
function readAutoFromPseudo(source, computed) {
	try {
		const owner = nodeProperty(source, "ownerDocument");
		const view = readDOMProperty(owner, "defaultView");
		if (!view) return false;
		const sheets = readDOMProperty(owner, "adoptedStyleSheets");
		const Sheet = readDOMProperty(view, "CSSStyleSheet");
		if (!sheets || !Sheet) return false;
		const root = readDOMProperty(owner, "documentElement");
		const path = [];
		for (let node = source; node && node !== root; node = nodeProperty(node, "parentElement")) {
			if (!nodeProperty(node, "parentElement")) return false;
			let index = 1;
			for (let sibling = elementProperty(node, "previousElementSibling"); sibling; sibling = elementProperty(sibling, "previousElementSibling")) index += 1;
			path.push(`:nth-child(${index})`);
		}
		const selector = [":root", ...path.reverse()].join(" > ");
		const sheet = new Sheet();
		const apply = (size) => readDOMMethod(sheet, "replaceSync")(`${selector}::after{height:${size}!important;block-size:${size}!important}`);
		const testSize = (expected) => {
			const pseudo = computed(source, "::after");
			return ["none", "normal"].includes(value(pseudo, "content")) && sizes.every((name) => value(pseudo, name) === expected);
		};
		apply("91px");
		const index = readDOMProperty(sheets, "length");
		try {
			Reflect.apply(Array.prototype.push, sheets, [sheet]);
			if (!testSize("91px")) return false;
			apply("inherit");
			return testSize("auto");
		} finally {
			if (readDOMProperty(sheets, index) === sheet) Reflect.apply(Array.prototype.splice, sheets, [index, 1]);
		}
	} catch (_a) {
		return false;
	}
}
function canRestoreAuto(source, margins, plan, computed) {
	var _a;
	const map = (_a = Object.getOwnPropertyDescriptor(Element.prototype, "computedStyleMap")) === null || _a === void 0 ? void 0 : _a.value;
	if (!map) return observedEndMargin(source, margins, plan, computed) || hasFollowingInlineBox(source, computed) && readAutoFromPseudo(source, computed);
	try {
		const style = Reflect.apply(map, source, []);
		return sizes.every((name) => {
			const size = readDOMMethod(style, "get")(name);
			return size && readDOMMethod(size, "toString")() === "auto";
		});
	} catch (_b) {
		return false;
	}
}
function adjoiningChild(source, style, ends) {
	for (let child = nodeProperty(source, "lastChild"); child; child = nodeProperty(child, "previousSibling")) {
		const type = nodeProperty(child, "nodeType");
		if (type === Node.TEXT_NODE && textHasLine(child, style)) return;
		if (type === Node.ELEMENT_NODE) {
			const end = ends.get(child);
			if (end && end !== "boxless") return child;
			if (end !== "boxless") return;
		}
	}
}
/** Keep source auto sizing where freezing it would trap an adjoining end margin. */
function preserveNestedBlockSize(plan, source, copy, style) {
	if (elementProperty(source, "namespaceURI") !== "http://www.w3.org/1999/xhtml") return;
	const get = readDOMMethod(style, "getPropertyValue");
	const display = get("display");
	const position = get("position");
	if (display === "none" || ["absolute", "fixed"].includes(position)) {
		plan.ends.set(source, "boxless");
		return;
	}
	if (!["block", "flow-root"].includes(display) || get("float") !== "none" || get("writing-mode") !== "horizontal-tb" || get("clear") !== "none") return;
	const ownMargin = parseFloat(get("margin-bottom"));
	if (ownMargin) plan.ends.set(source, includeMargin(noMargins, ownMargin));
	if (display !== "block") return;
	const child = adjoiningChild(source, style, plan.ends);
	if (!child) return;
	const localName = elementProperty(source, "localName");
	if (elementProperty(source, "assignedSlot") || elementProperty(source, "shadowRoot") || localName.includes("-") || /^(html|body|fieldset|legend|button|details|summary|slot|iframe|marquee)$/.test(localName) || ["overflow-x", "overflow-y"].some((name) => get(name) !== "visible") || [
		"padding-bottom",
		"border-bottom-width",
		"min-height"
	].some((name) => parseFloat(get(name)) !== 0) || get("contain") !== "none" || !["", "normal"].includes(get("container-type")) || !["", "visible"].includes(get("content-visibility")) || !["", "normal"].includes(get("align-content")) || ["column-count", "column-width"].some((name) => !["", "auto"].includes(get(name))) || !["", "none"].includes(get("column-span")) || !(parseFloat(get("height")) > 0)) return;
	const rects = Reflect.apply(Element.prototype.getClientRects, source, []);
	const childRects = Reflect.apply(Element.prototype.getClientRects, child, []);
	if (readDOMProperty(rects, "length") !== 1 || readDOMProperty(childRects, "length") !== 1 || readDOMProperty(readDOMProperty(rects, 0), "bottom") !== readDOMProperty(readDOMProperty(childRects, 0), "bottom")) return;
	const computed = readDOMMethod(readDOMProperty(nodeProperty(source, "ownerDocument"), "defaultView") || window, "getComputedStyle");
	let parent = getStyleParent(source);
	while (parent) {
		const parentDisplay = value(computed(parent), "display");
		if (/^(inline-)?(flex|grid)$/.test(parentDisplay)) return;
		if (parentDisplay !== "contents") break;
		parent = getStyleParent(parent);
	}
	const margins = plan.ends.get(child);
	if (!margins || margins === "boxless" || afterBox(source, computed) || !canRestoreAuto(source, margins, plan, computed)) return;
	const target = elementStyle(copy);
	sizes.forEach((name) => {
		readDOMMethod(target, "setProperty")(name, "auto", readDOMMethod(target, "getPropertyPriority")(name));
	});
	plan.ends.set(source, ownMargin ? includeMargin(margins, ownMargin) : margins);
}
// node_modules/html-to-image/es/root-fixed-origin.js
var html$2 = "http://www.w3.org/1999/xhtml";
var geometry$1 = [
	"left",
	"top",
	"width",
	"height"
];
var layoutUnitsPerPixel = 64;
function allowsExternalFixedOffsets(options) {
	var _a;
	return !(((_a = options.plugins) === null || _a === void 0 ? void 0 : _a.some(({ transformClone }) => transformClone)) || Object.keys(options.style || {}).length || options.width != null || options.height != null);
}
function fixedOriginBox(node) {
	const boxes = Reflect.apply(Element.prototype.getClientRects, node, []);
	if (readDOMProperty(boxes, "length") === 1) return readDOMProperty(boxes, 0);
}
function fixedOriginBoxKey(box) {
	return geometry$1.map((key) => readDOMProperty(box, key)).join(",");
}
function elementPath(root, target) {
	const path = [];
	let node = target;
	while (node && node !== root) {
		const parent = nodeProperty(node, "parentElement");
		if (!parent) return "";
		const children = elementProperty(parent, "children");
		let index = -1;
		for (let i = 0; i < readDOMProperty(children, "length"); i += 1) if (readDOMProperty(children, i) === node) {
			index = i;
			break;
		}
		if (index < 0) return "";
		path.unshift(index);
		node = parent;
	}
	return node === root ? path.join(".") : "";
}
function fixedLayoutKey(style) {
	const order = [];
	const item = readDOMMethod(style, "item");
	const value = readDOMMethod(style, "getPropertyValue");
	const priority = readDOMMethod(style, "getPropertyPriority");
	const length = readDOMProperty(style, "length");
	for (let i = 0; i < length; i += 1) {
		const name = item(i);
		if (name === "color" || name === "background-color") continue;
		order.push(name, value(name), priority(name));
	}
	return JSON.stringify(order);
}
function rememberFixedHookBaseline(plan, source, copy) {
	if (elementProperty(copy, "namespaceURI") !== html$2 || elementProperty(source, "namespaceURI") !== html$2) return;
	const style = elementStyle(copy);
	if (readDOMMethod(style, "getPropertyValue")("position") !== "fixed") return;
	const box = fixedOriginBox(source);
	if (box) plan.baseline.set(copy, {
		layout: fixedLayoutKey(style),
		box: fixedOriginBoxKey(box)
	});
}
function translationOnGrid(style, allowTransform, unitsPerPixel = 1, allowFractional = false) {
	const value = readDOMMethod(style, "getPropertyValue");
	if ([
		"translate",
		"rotate",
		"scale",
		"perspective",
		"offset-path"
	].some((name) => !["", "none"].includes(value(name))) || ![
		"",
		"normal",
		"1"
	].includes(value("zoom"))) return;
	const transform = value("transform");
	if (transform === "none") return [0, 0];
	if (!allowTransform) return;
	const match = /^matrix\(1, 0, 0, 1, (-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\)$/.exec(transform);
	if (!match) return;
	const translation = [Number(match[1]), Number(match[2])];
	if (allowFractional ? translation.every((axis) => Number.isInteger(axis * unitsPerPixel)) : translation.every(Number.isInteger)) return translation;
}
function matchesFractionalTranslation(source, copy, [x, y]) {
	var _a, _b;
	const computedMap = (_a = Object.getOwnPropertyDescriptor(Element.prototype, "computedStyleMap")) === null || _a === void 0 ? void 0 : _a.value;
	const inlineMap = (_b = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "attributeStyleMap")) === null || _b === void 0 ? void 0 : _b.get;
	if (!computedMap || !inlineMap || typeof CSSTransformValue !== "function") return false;
	try {
		const sourceStyle = Reflect.apply(computedMap, source, []);
		const cloneStyle = Reflect.apply(inlineMap, copy, []);
		const toMatrix = readDOMProperty(CSSTransformValue.prototype, "toMatrix");
		return [sourceStyle, cloneStyle].every((style) => {
			const transform = readDOMMethod(style, "get")("transform");
			const matrix = Reflect.apply(toMatrix, transform, []);
			return readDOMProperty(matrix, "is2D") && readDOMProperty(matrix, "a") === 1 && readDOMProperty(matrix, "b") === 0 && readDOMProperty(matrix, "c") === 0 && readDOMProperty(matrix, "d") === 1 && readDOMProperty(matrix, "e") === x && readDOMProperty(matrix, "f") === y;
		});
	} catch (_c) {
		return false;
	}
}
function pixelAligned(box) {
	return geometry$1.every((key) => Number.isInteger(readDOMProperty(box, key)));
}
function keepsLocalFixedAnchor(source, copy) {
	const original = readDOMMethod(source, "getPropertyValue");
	const value = readDOMMethod(copy, "getPropertyValue");
	const transform = value("transform");
	return original("position") === "absolute" && value("position") === "absolute" && value("overflow-x") === "visible" && value("overflow-y") === "visible" && transform !== "none" && original("transform") === transform && translationOnGrid(copy, true) && geometry$1.every((name) => {
		const length = value(name);
		return /^-?\d+px$/.test(length) && length === original(name);
	});
}
function externalFixedOffsets(root, clone, children, rootBox, options, baseline, fractional) {
	var _a;
	if (!pixelAligned(rootBox)) return;
	if ((options.onClone || options.onCloneNode) && !baseline || !allowsExternalFixedOffsets(options) || readDOMProperty(root, "scrollLeft") || readDOMProperty(root, "scrollTop")) return;
	if (baseline && baseline.size !== children.length) return;
	const task = getTask(options);
	const offsetParent = (_a = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent")) === null || _a === void 0 ? void 0 : _a.get;
	if (!task || !offsetParent) return;
	const owner = nodeProperty(root, "ownerDocument");
	const view = readDOMProperty(owner, "defaultView");
	if (!view) return;
	const computed = readDOMMethod(view, "getComputedStyle");
	const outside = /* @__PURE__ */ new Set();
	for (let node = root; node; node = nodeProperty(node, "parentElement")) {
		if (elementProperty(node, "namespaceURI") !== html$2 || elementProperty(node, "assignedSlot") || !translationOnGrid(computed(node), node !== root)) return;
		if (node !== root) outside.add(node);
	}
	if (!outside.has(readDOMProperty(owner, "documentElement"))) return;
	const offsets = [];
	const animations = Element.prototype.getAnimations;
	for (let i = 0; i < children.length; i += 1) {
		const child = children[i];
		const source = task.getCloneSource(child);
		if (!source || elementProperty(source, "namespaceURI") !== html$2 || elementProperty(source, "assignedSlot")) return;
		const sourceParent = nodeProperty(source, "parentElement");
		const copyParent = nodeProperty(child, "parentElement");
		const anchor = Reflect.apply(offsetParent, source, []);
		if (anchor && !outside.has(anchor)) {
			if (baseline || options.filter || anchor !== sourceParent || !copyParent || nodeProperty(anchor, "parentElement") !== root || nodeProperty(copyParent, "parentElement") !== clone || task.getCloneSource(copyParent) !== anchor || elementProperty(anchor, "namespaceURI") !== html$2 || elementProperty(anchor, "assignedSlot") || !keepsLocalFixedAnchor(computed(anchor), elementStyle(copyParent)) || animations && [anchor, source].some((node) => Reflect.apply(animations, node, []).length)) return;
			continue;
		}
		if (copyParent !== clone || sourceParent !== root) return;
		const style = elementStyle(child);
		const value = readDOMMethod(style, "getPropertyValue");
		const original = baseline === null || baseline === void 0 ? void 0 : baseline.get(child);
		if (baseline && (!original || value("position") !== "fixed" || readDOMMethod(computed(source), "getPropertyValue")("position") !== "fixed" || original.layout !== fixedLayoutKey(style))) return;
		const translation = translationOnGrid(style, true, layoutUnitsPerPixel, !!fractional);
		const transform = value("transform");
		if (!translation || transform !== "none" && readDOMMethod(computed(source), "getPropertyValue")("transform") !== transform || !/^\d+(?:\.\d+)?px$/.test(value("width")) || !/^\d+(?:\.\d+)?px$/.test(value("height")) || animations && Reflect.apply(animations, source, []).length) return;
		const box = fixedOriginBox(source);
		if (!box || !pixelAligned(box) || !readDOMProperty(box, "width") || !readDOMProperty(box, "height") || original && original.box !== fixedOriginBoxKey(box)) return;
		const [translateX, translateY] = translation;
		const left = readDOMProperty(box, "left") - translateX - readDOMProperty(rootBox, "left") - parseFloat(value("margin-left"));
		const top = readDOMProperty(box, "top") - translateY - readDOMProperty(rootBox, "top") - parseFloat(value("margin-top"));
		if (!Number.isFinite(left) || !Number.isFinite(top) || translation.some((axis) => !Number.isInteger(axis)) && (![left, top].every((axis) => Number.isInteger(axis * layoutUnitsPerPixel)) || !matchesFractionalTranslation(source, child, translation))) return;
		offsets.push({
			style,
			left,
			top
		});
		if (translation.some((axis) => !Number.isInteger(axis)) && fractional) {
			const path = elementPath(clone, child);
			if (!path) return;
			fractional.set(path, {
				x: translateX,
				y: translateY,
				width: readDOMProperty(box, "width"),
				height: readDOMProperty(box, "height")
			});
		}
	}
	return offsets;
}
// node_modules/html-to-image/es/root-layer-context.js
function layerHeader(text, delimiter) {
	for (let i = 0; i < text.length; i += 1) {
		if (text[i] === "\\") {
			i += 1;
			continue;
		}
		if (text[i] === delimiter) return text.slice(0, i).trim();
	}
}
/**
* Snapshot only the source document's named-layer establishment order.
* '' means capture-local layer envelopes already contain the relevant context.
* undefined means external context cannot be safely reconstructed. The result
* owns no source nodes, CSSRule objects, callbacks or resource declarations.
*/
function getRootLayerContext(root) {
	var _a;
	try {
		const owner = nodeProperty(root, "ownerDocument");
		if (!owner || nodeRoot(root) !== owner) return;
		const stack = /* @__PURE__ */ new Set();
		const empty = () => ({
			text: "",
			present: false,
			anonymous: false
		});
		const append = (target, value) => {
			target.text += value.text;
			target.present || (target.present = value.present);
			target.anonymous || (target.anonymous = value.anonymous);
		};
		const rules = (list) => {
			const result = empty();
			for (let i = 0; i < readDOMProperty(list, "length"); i += 1) {
				const rule = readDOMProperty(list, i);
				const cssText = readDOMProperty(rule, "cssText");
				const children = readDOMProperty(rule, "cssRules");
				if (/^@layer(?:\s|\{)/i.test(cssText)) {
					if (children) {
						const header = layerHeader(cssText, "{");
						const nested = rules(children);
						if (!header || !nested) return;
						append(result, {
							text: `${header}{${nested.text}}`,
							present: true,
							anonymous: header.slice(6).trim() === "" || nested.anonymous
						});
					} else {
						const header = layerHeader(cssText, ";");
						if (!header || !header.slice(6).trim()) return;
						append(result, {
							text: header + ";",
							present: true,
							anonymous: false
						});
					}
					continue;
				}
				if (readDOMProperty(rule, "type") === CSSRule.IMPORT_RULE) {
					const imported = rule;
					if (readDOMProperty(imported, "layerName") !== null) return;
					const child = readDOMProperty(imported, "styleSheet");
					if (!child) return;
					const nested = sheet(child);
					if (!nested) return;
					if (nested.present && readDOMProperty(imported, "supportsText") !== null) return;
					append(result, nested);
					continue;
				}
				if (children) {
					const nested = rules(children);
					if (!nested || nested.present) return;
				}
			}
			return result;
		};
		const sheet = (value) => {
			if (readDOMProperty(value, "disabled")) return empty();
			if (stack.has(value)) return;
			stack.add(value);
			try {
				const result = rules(readDOMProperty(value, "cssRules"));
				if (!result) return;
				const media = readDOMProperty(readDOMProperty(value, "media"), "mediaText").trim().toLowerCase();
				if (result.present && media && media !== "all") return;
				return result;
			} finally {
				stack.delete(value);
			}
		};
		const declared = readDOMProperty(owner, "styleSheets");
		const adopted = readDOMProperty(owner, "adoptedStyleSheets") || [];
		const sheets = [];
		for (let i = 0; i < readDOMProperty(declared, "length"); i += 1) sheets.push(readDOMProperty(declared, i));
		for (let i = 0; i < readDOMProperty(adopted, "length"); i += 1) sheets.push(readDOMProperty(adopted, i));
		const result = empty();
		let external = false;
		for (let i = 0; i < sheets.length; i += 1) {
			const value = sheets[i];
			const context = sheet(value);
			if (!context) return;
			const node = readDOMProperty(value, "ownerNode");
			const contains = (_a = Object.getOwnPropertyDescriptor(Node.prototype, "contains")) === null || _a === void 0 ? void 0 : _a.value;
			if (typeof contains !== "function") return;
			if (context.present && (!node || !Reflect.apply(contains, root, [node]))) external = true;
			append(result, context);
		}
		if (!external) return "";
		if (result.anonymous) return;
		return result.text;
	} catch (_b) {
		return;
	}
}
// node_modules/html-to-image/es/css-nesting.js
function resolveNestedSelector(selector, parent) {
	const scope = `:is(${parent})`;
	const selectors = [];
	let branch = "";
	let nested = false;
	let token = false;
	let quote = "";
	let brackets = 0;
	let parentheses = 0;
	const finish = () => {
		selectors.push(nested || !token ? branch : `${scope} ${branch}`);
		branch = "";
		nested = false;
		token = false;
	};
	for (let offset = 0; offset < selector.length; offset += 1) {
		const char = selector[offset];
		if (char === "\\") {
			branch += char;
			if (offset + 1 < selector.length) branch += selector[++offset];
			token = true;
			continue;
		}
		if (quote) {
			branch += char;
			if (char === quote) quote = "";
			continue;
		}
		if (char === "/" && selector[offset + 1] === "*") {
			const end = selector.indexOf("*/", offset + 2);
			const next = end < 0 ? selector.length : end + 2;
			branch += selector.slice(offset, next);
			offset = next - 1;
			continue;
		}
		if (char === "\"" || char === "'") quote = char;
		if (char === "[") brackets += 1;
		else if (char === "]") brackets -= 1;
		else if (!brackets && char === "(") parentheses += 1;
		else if (!brackets && char === ")") parentheses -= 1;
		if (!brackets && !parentheses && char === ",") finish();
		else if (!brackets && char === "&") {
			branch += scope;
			nested = true;
			token = true;
		} else {
			branch += char;
			if (!/[ \t\r\n\f]/.test(char)) token = true;
		}
	}
	finish();
	return selectors.join(",");
}
// node_modules/html-to-image/es/root-margin-cascade.js
var physical = [
	"margin-top",
	"margin-right",
	"margin-bottom",
	"margin-left"
];
/** Quotes/comments/functions are opaque, including every URL. */
function boundaries(text, from, to, wanted) {
	const found = [];
	let quote = "", comment = false, round = 0, square = 0;
	for (let i = from; i < to; i += 1) {
		const c = text[i], next = text[i + 1];
		if (comment) {
			if (c === "*" && next === "/") {
				comment = false;
				i += 1;
			}
			continue;
		}
		if (c === "\\") {
			i += 1;
			continue;
		}
		if (quote) {
			if (c === quote) quote = "";
			continue;
		}
		if (c === "/" && next === "*") {
			comment = true;
			i += 1;
			continue;
		}
		if (c === "\"" || c === "'") {
			quote = c;
			continue;
		}
		if (c === "(") round += 1;
		if (c === ")") round -= 1;
		if (c === "[") square += 1;
		if (c === "]") square -= 1;
		if (!round && !square && wanted.includes(c)) found.push(i);
	}
	return quote || comment || round || square ? void 0 : found;
}
var trivia = (value) => value.replace(/\/\*[\s\S]*?\*\//g, "").trim();
var rootCascadeKey = (selector, property, values, priority) => [
	selector,
	property,
	...values,
	priority
].join("\0");
var keyFor = (selector, declaration) => rootCascadeKey(selector, declaration.property, declaration.values.map(({ value }) => value), declaration.priority);
var scalar = (value) => {
	const match = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(px)?$/i.exec(value);
	const number = match ? Number(match[1]) : NaN;
	return match && Number.isFinite(number) && (match[2] || number === 0) ? `${number}px` : void 0;
};
var method = (prototype, name, receiver, args) => {
	var _a;
	const call = (_a = Object.getOwnPropertyDescriptor(prototype, name)) === null || _a === void 0 ? void 0 : _a.value;
	return typeof call === "function" ? Reflect.apply(call, receiver, args) : void 0;
};
var matches$1 = (node, selector) => Boolean(method(Element.prototype, "matches", node, [selector]));
var contains = (root, node) => Boolean(method(Node.prototype, "contains", root, [node]));
function parse(text) {
	try {
		return parseRules(text);
	} catch (_a) {
		return;
	}
}
function readRootStyleRules(text, read) {
	const xml = new DOMParser().parseFromString("<svg xmlns=\"http://www.w3.org/2000/svg\"/>", "image/svg+xml");
	const style = readDOMMethod(xml, "createElementNS")("http://www.w3.org/2000/svg", "style");
	writeDOMProperty(style, "textContent", text);
	readDOMMethod(readDOMProperty(xml, "documentElement"), "appendChild")(style);
	try {
		const sheet = readDOMProperty(style, "sheet");
		if (sheet) return read(readDOMProperty(sheet, "cssRules"));
	} finally {
		readDOMMethod(style, "remove")();
	}
}
function parseRules(text) {
	return readRootStyleRules(text, (nativeRules) => {
		const result = [];
		let layered = false, nested = false;
		const visit = (nativeRules, from, to, parent) => {
			const marks = boundaries(text, from, to, "{};");
			if (!marks) return false;
			let previous = from, index = 0, n = 0;
			while (n < marks.length) {
				const open = marks[n];
				const parsed = readDOMProperty(nativeRules, index++);
				if (!parsed) return false;
				const selector = text.slice(previous, open).trim();
				const header = trivia(selector);
				if (text[open] === ";") {
					if (!/^@layer\s/i.test(header) || !/^@layer\s/i.test(readDOMProperty(parsed, "cssText")) || readDOMProperty(parsed, "cssRules")) return false;
					layered = true;
					previous = open + 1;
					n += 1;
					continue;
				}
				if (text[open] !== "{") return false;
				let depth = 1, end = n + 1;
				while (end < marks.length && depth) {
					if (text[marks[end]] === "{") depth += 1;
					if (text[marks[end]] === "}") depth -= 1;
					if (depth) end += 1;
				}
				if (depth) return false;
				const close = marks[end];
				if (/^@layer(?:\s|$)/i.test(header)) {
					if (parent) return false;
					const children = readDOMProperty(parsed, "cssRules");
					if (!children || !visit(children, open + 1, close)) return false;
					layered = true;
				} else {
					if (!header || header.startsWith("@") || !parent && selector.includes("/*") || readDOMProperty(parsed, "type") !== 1) return false;
					const authored = readDOMProperty(parsed, "selectorText");
					const canonical = parent ? resolveNestedSelector(authored, parent) : authored;
					if (/\[\s*(?:[^\]"']*\|)?style(?:\s|[~|^$*]?=|\])/i.test(canonical)) return false;
					const css = readDOMProperty(parsed, "style");
					const children = readDOMProperty(parsed, "cssRules");
					const hasChildren = children && readDOMProperty(children, "length") > 0;
					const unsafeSelector = /:((?!first-of-type\b)[\w-])/.test(authored) || /(^|[\s>+~])([A-Z][\w-]*)/.test(authored) || /\[\s*[A-Z]/.test(authored);
					if (marks.slice(n + 1, end).some((at) => text[at] === "{" || text[at] === "}")) {
						const relations = boundaries(authored, 0, authored.length, ",>+~ \n	\r\f");
						if (!hasChildren || readDOMProperty(css, "length") || unsafeSelector || !relations || relations.length || !visit(children, open + 1, close, canonical)) return false;
						nested = true;
						previous = close + 1;
						n = end + 1;
						continue;
					}
					if (hasChildren) return false;
					if (readDOMMethod(css, "getPropertyValue")("all")) return false;
					if ([
						"margin-block-start",
						"margin-block-end",
						"margin-inline-start",
						"margin-inline-end"
					].some((p) => readDOMMethod(css, "getPropertyValue")(p))) return false;
					const semis = boundaries(text, open + 1, close, ";");
					if (!semis) return false;
					const declarations = [], covered = /* @__PURE__ */ new Set();
					let start = open + 1;
					let expandedShorthand = false;
					let escapedProperty = false;
					{
						const items0 = [...semis, close];
						for (let index0 = 0; index0 < items0.length; index0++) {
							const end = items0[index0];
							const colons = boundaries(text, start, end, ":");
							if (!colons) return false;
							if (colons.length) {
								const colon = colons[0], property = trivia(text.slice(start, colon)).toLowerCase();
								escapedProperty || (escapedProperty = property.includes("\\"));
								if (property === "margin" || physical.includes(property)) {
									if (text.slice(start, end).includes("/*")) return false;
									const raw = trivia(text.slice(colon + 1, end));
									const priority = /!\s*important\s*$/i.test(raw) ? "important" : "";
									const authored = raw.replace(/!\s*important\s*$/i, "").trim();
									const uniform = scalar(authored);
									const properties = property === "margin" ? physical : [property];
									if (!uniform) {
										const components = authored.split(/\s+/);
										if (property !== "margin" || components.length > physical.length || !components.every(scalar)) return false;
										expandedShorthand = true;
									}
									const values = [];
									for (let index = 0; index < properties.length; index += 1) {
										const side = properties[index];
										if (covered.has(side)) return false;
										const value = uniform || scalar(readDOMMethod(css, "getPropertyValue")(side));
										if (!value || !uniform && readDOMMethod(css, "getPropertyPriority")(side) !== priority) return false;
										covered.add(side);
										values.push({
											property: side,
											value
										});
									}
									declarations.push({
										start,
										end: end < close ? end + 1 : end,
										property,
										priority,
										values
									});
								}
							}
							start = end + 1;
						}
					}
					if (expandedShorthand && escapedProperty) return false;
					if (physical.some((p) => Boolean(readDOMMethod(css, "getPropertyValue")(p)) !== covered.has(p))) return false;
					if (declarations.length && unsafeSelector) return false;
					result.push({
						start: previous,
						end: close + 1,
						selector: parent ? canonical : selector,
						canonical,
						restoreSelector: parent ? selector : void 0,
						declarations
					});
				}
				previous = close + 1;
				n = end + 1;
			}
			return index === readDOMProperty(nativeRules, "length") && !trivia(text.slice(previous, to));
		};
		return visit(nativeRules, 0, text.length) && !(nested && layered) ? {
			rules: result,
			layered,
			nested
		} : void 0;
	});
}
function prepareMarginCascade(root, inputs) {
	if ([
		"canvas",
		"video",
		"iframe"
	].includes(elementProperty(root, "localName"))) return;
	const sourceRoot = nodeRoot(root);
	const owner = nodeProperty(root, "ownerDocument");
	if (!sourceRoot || nodeProperty(sourceRoot, "nodeType") !== Node.DOCUMENT_NODE || readDOMProperty(owner, "compatMode") !== "CSS1Compat") return;
	const styles = method(Element.prototype, "querySelectorAll", root, ["style,link"]);
	let hasImportant = false;
	try {
		for (let index = 0; index < readDOMProperty(styles, "length"); index += 1) {
			const sourceStyle = readDOMProperty(styles, index);
			if (elementProperty(sourceStyle, "localName") !== "style") return;
			const type = readDOMMethod(sourceStyle, "getAttribute")("type");
			const media = readDOMMethod(sourceStyle, "getAttribute")("media");
			if (type && type.toLowerCase() !== "text/css" || media && media.toLowerCase() !== "all") return;
			const sheet = readDOMProperty(sourceStyle, "sheet");
			if (!sheet || readDOMProperty(sheet, "disabled")) return;
			const inspect = (rules) => {
				for (let index = 0; index < readDOMProperty(rules, "length"); index += 1) {
					const rule = readDOMProperty(rules, index);
					if (readDOMProperty(rule, "type") === 1) {
						const declaration = readDOMProperty(rule, "style");
						if (physical.some((property) => readDOMMethod(declaration, "getPropertyPriority")(property) === "important")) hasImportant = true;
						const children = readDOMProperty(rule, "cssRules");
						if (children && readDOMProperty(children, "length")) {
							if (readDOMProperty(declaration, "length") || !inspect(children)) return false;
						}
					} else {
						if (!/^@layer(?:\s|\{)/i.test(readDOMProperty(rule, "cssText"))) return false;
						const children = readDOMProperty(rule, "cssRules");
						if (children && !inspect(children)) return false;
					}
				}
				return true;
			};
			if (!inspect(readDOMProperty(sheet, "cssRules"))) return;
		}
	} catch (_a) {
		return;
	}
	if (!hasImportant) return;
	const sourceTargets = /* @__PURE__ */ new WeakMap(), sourceStyles = /* @__PURE__ */ new WeakMap();
	const all = [], seen = /* @__PURE__ */ new Set();
	const rootId = method(Element.prototype, "getAttribute", root, ["id"]);
	let anchor = rootId && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(rootId) ? "#" + rootId : void 0;
	if (anchor) {
		if (readDOMProperty(method(Document.prototype, "querySelectorAll", owner, [anchor]), "length") !== 1) anchor = void 0;
	}
	let id = 0;
	const styleInputs = [];
	inputs.forEach((input, index) => sourceTargets.set(input.source, {
		key: index,
		properties: input.properties
	}));
	for (let s = 0; s < readDOMProperty(styles, "length"); s += 1) {
		const style = readDOMProperty(styles, s);
		if (elementProperty(style, "localName") !== "style") return;
		const type = readDOMMethod(style, "getAttribute")("type");
		const media = readDOMMethod(style, "getAttribute")("media");
		if (type && type.toLowerCase() !== "text/css" || media && media.toLowerCase() !== "all") return;
		const text = nodeProperty(style, "textContent") || "", parsed = parse(text);
		if (!parsed) return;
		const rules = parsed.rules;
		const margins = [];
		{
			const items1 = rules;
			for (let index1 = 0; index1 < items1.length; index1++) {
				const rule = items1[index1];
				const items2 = rule.declarations;
				for (let index2 = 0; index2 < items2.length; index2++) {
					const declaration = items2[index2];
					const key = keyFor(rule.canonical, declaration);
					if (seen.has(`${s}\0${key}`)) return;
					seen.add(`${s}\0${key}`);
					const branchesAt = boundaries(rule.selector, 0, rule.selector.length, ",");
					if (!branchesAt) return;
					const branches = [];
					let start = 0;
					{
						const items3 = [...branchesAt, rule.selector.length];
						for (let index3 = 0; index3 < items3.length; index3++) {
							const end = items3[index3];
							branches.push(rule.selector.slice(start, end).trim());
							start = end + 1;
						}
					}
					for (let branchIndex = 0; branchIndex < branches.length; branchIndex += 1) {
						const branch = branches[branchIndex];
						const relations = boundaries(branch, 0, branch.length, ">+~ \n	\r\f");
						if (!relations) return;
						if (relations.length) {
							const branchAnchor = anchor && rule.restoreSelector ? `:is(${anchor})` : anchor;
							if (!branchAnchor || !branch.startsWith(branchAnchor)) return;
							const rest = branch.slice(relations[0]).trimStart();
							if (rest.startsWith("+") || rest.startsWith("~")) return;
							const afterId = branch[branchAnchor.length];
							if (afterId && /[A-Za-z0-9_-]/.test(afterId)) return;
						} else if (branch.includes(":first-of-type")) return;
					}
					const matched = branches.map((branch) => inputs.map((input, index) => matches$1(input.source, branch) ? index : -1).filter((index) => index >= 0));
					const item = {
						id: ++id,
						key,
						selector: rule.selector,
						branches,
						priority: declaration.priority,
						properties: declaration.values.map(({ property }) => property),
						matches: matched
					};
					margins.push(item);
					all.push(item);
				}
			}
		}
		const dto = {
			text,
			margins,
			rules,
			layered: parsed.layered,
			nested: parsed.nested
		};
		sourceStyles.set(style, dto);
		styleInputs.push(dto);
	}
	if (!all.some((item) => item.priority === "important")) return;
	const layerContext = getRootLayerContext(root);
	if (styleInputs.some((input) => input.nested) && (styleInputs.some((input) => input.layered) || layerContext !== "")) return;
	if (layerContext === void 0 && styleInputs.some((input) => input.layered)) return;
	return {
		sourceTargets,
		sourceStyles,
		targets: [],
		styles: [],
		margins: all,
		inputs: styleInputs,
		layerContext,
		nonce: Math.random().toString(36).slice(2),
		disposed: false
	};
}
function bindMarginStyle(plan, source, clone) {
	const dto = plan === null || plan === void 0 ? void 0 : plan.sourceStyles.get(source);
	if (plan && !plan.disposed && dto) plan.styles.push({
		clone,
		dto
	});
}
function bindMarginTarget(plan, source, clone, properties) {
	const dto = plan === null || plan === void 0 ? void 0 : plan.sourceTargets.get(source);
	if (!plan || plan.disposed || !dto) return false;
	const known = plan.targets.find((target) => target.clone === clone);
	if (known) properties.forEach((p) => {
		if (!known.properties.includes(p)) known.properties.push(p);
	});
	else plan.targets.push({
		key: dto.key,
		clone,
		properties: [...properties]
	});
	return true;
}
function path(root, target) {
	const parts = [];
	let node = target;
	while (node !== root) {
		const parent = nodeProperty(node, "parentElement");
		if (!parent) return;
		const children = elementProperty(parent, "children");
		let index = -1;
		for (let i = 0; i < readDOMProperty(children, "length"); i += 1) if (readDOMProperty(children, i) === node) index = i + 1;
		if (index < 0) return;
		parts.unshift(index);
		node = parent;
	}
	return "*|*:root > *|foreignObject > *|*:nth-child(1)" + parts.map((index) => ` > *|*:nth-child(${index})`).join("");
}
var suffix = (selector, paths) => {
	const commas = boundaries(selector, 0, selector.length, ",");
	const result = [];
	let start = 0;
	{
		const items4 = [...commas, selector.length];
		for (let index4 = 0; index4 < items4.length; index4++) {
			const end = items4[index4];
			result.push(`${selector.slice(start, end).trim()}:not(:where(${paths.join(",")}))`);
			start = end + 1;
		}
	}
	return result.join(",");
};
var channel = (plan, target, property, kind) => `--hti-${plan.nonce}-${target.key}-${property}-${kind}`;
function restoreInline(plan) {
	{
		const items5 = plan.targets;
		for (let index5 = 0; index5 < items5.length; index5++) {
			const target = items5[index5];
			const style = elementStyle(target.clone);
			{
				const items6 = target.properties;
				for (let index6 = 0; index6 < items6.length; index6++) {
					const property = items6[index6];
					const logical = property === "margin-top" ? "margin-block-start" : property === "margin-bottom" ? "margin-block-end" : property === "margin-left" ? "margin-inline-start" : "margin-inline-end";
					if (!readDOMMethod(style, "getPropertyValue")(property) && !readDOMMethod(style, "getPropertyValue")(logical) && !readDOMMethod(style, "getPropertyValue")("margin")) readDOMMethod(style, "setProperty")(property, "0px");
				}
			}
		}
	}
}
/** Run after resource embedding; only clone refs/primitive source DTOs are owned. */
function finishMarginCascade(plan, root) {
	if (!plan || plan.disposed) return;
	try {
		if (nodeProperty(root, "isConnected")) {
			restoreInline(plan);
			return;
		}
		const targets = plan.targets.filter((target) => contains(root, target.clone));
		const styles = plan.styles.filter((style) => contains(root, style.clone));
		if (!targets.length || !styles.length) {
			restoreInline(plan);
			return;
		}
		const paths = /* @__PURE__ */ new Map();
		{
			const items7 = targets;
			for (let index7 = 0; index7 < items7.length; index7++) {
				const target = items7[index7];
				const value = path(root, target.clone);
				if (!value) {
					restoreInline(plan);
					return;
				}
				paths.set(target, value);
			}
		}
		let layered = plan.inputs.some((input) => input.layered);
		let nested = plan.inputs.some((input) => input.nested);
		const output = [];
		{
			const items8 = styles;
			for (let index8 = 0; index8 < items8.length; index8++) {
				const bound = items8[index8];
				const text = nodeProperty(bound.clone, "textContent") || "", parsed = parse(text);
				if (!parsed) {
					restoreInline(plan);
					return;
				}
				const rules = parsed.rules;
				layered || (layered = parsed.layered);
				nested || (nested = parsed.nested);
				const prior = new Map(bound.dto.margins.map((item) => [item.key, item]));
				const counts = /* @__PURE__ */ new Map();
				{
					const items9 = rules;
					for (let index9 = 0; index9 < items9.length; index9++) {
						const rule = items9[index9];
						const items10 = rule.declarations;
						for (let index10 = 0; index10 < items10.length; index10++) {
							const declaration = items10[index10];
							const key = keyFor(rule.canonical, declaration);
							counts.set(key, (counts.get(key) || 0) + 1);
						}
					}
				}
				if (Array.from(counts).some(([key, count]) => prior.has(key) && count !== 1)) {
					restoreInline(plan);
					return;
				}
				const edits = [];
				{
					const items11 = rules;
					for (let index11 = 0; index11 < items11.length; index11++) {
						const rule = items11[index11];
						const restores = [];
						{
							const items12 = rule.declarations;
							for (let index12 = 0; index12 < items12.length; index12++) {
								const declaration = items12[index12];
								const old = prior.get(keyFor(rule.canonical, declaration));
								if (!old) continue;
								const declarations = [];
								{
									const items13 = declaration.values;
									for (let index13 = 0; index13 < items13.length; index13++) {
										const { property, value } = items13[index13];
										const affected = targets.filter((target) => target.properties.includes(property));
										if (!affected.length) {
											declarations.push(`${property}:${value}${declaration.priority ? "!important" : ""};`);
											continue;
										}
										{
											const items14 = affected;
											for (let index14 = 0; index14 < items14.length; index14++) {
												const target = items14[index14];
												const initial = channel(plan, target, property, "initial"), active = channel(plan, target, property, "active");
												declarations.push(`${active}:calc(${value} * min(1,max(calc(var(${initial},0) - ${old.id}),calc(${old.id} - var(${initial},0)))))${declaration.priority ? "!important" : ""};`);
											}
										}
										restores.push(`${suffix(rule.restoreSelector || rule.selector, affected.map((target) => paths.get(target)))}{${property}:${value}${declaration.priority ? "!important" : ""}}`);
									}
								}
								edits.push({
									start: declaration.start,
									end: declaration.end,
									value: declarations.join("")
								});
							}
						}
						if (restores.length) edits.push({
							start: rule.end,
							end: rule.end,
							value: restores.join("")
						});
					}
				}
				edits.sort((a, b) => b.start - a.start);
				let next = text;
				{
					const items15 = edits;
					for (let index15 = 0; index15 < items15.length; index15++) {
						const edit = items15[index15];
						next = next.slice(0, edit.start) + edit.value + next.slice(edit.end);
					}
				}
				output.push({
					style: bound.clone,
					text: next
				});
			}
		}
		if (layered && plan.layerContext === void 0 || nested && (layered || plan.layerContext !== "")) {
			restoreInline(plan);
			return;
		}
		const helpers = [], reset = [];
		{
			const items16 = targets;
			for (let index16 = 0; index16 < items16.length; index16++) {
				const target = items16[index16];
				const items17 = target.properties;
				for (let index17 = 0; index17 < items17.length; index17++) {
					const property = items17[index17];
					const initial = channel(plan, target, property, "initial"), active = channel(plan, target, property, "active"), targetPath = paths.get(target);
					reset.push(layered ? `:where(${targetPath}){${property}:var(${active},0px)}` : `:where(${targetPath}){${initial}:0;${active}:0px;${property}:var(${active})}`);
					{
						const items18 = plan.margins;
						for (let index18 = 0; index18 < items18.length; index18++) {
							const old = items18[index18];
							if (old.properties.includes(property)) old.branches.forEach((branch, index) => {
								if (old.matches[index].includes(target.key)) helpers.push(`:is(${branch},:where(${targetPath})){${initial}:${old.id}${old.priority ? "!important" : ""}}`);
							});
						}
					}
				}
			}
		}
		if (layered) {
			const baseline = plan.inputs.map((input) => {
				let text = input.text;
				for (let index = input.rules.length - 1; index >= 0; index -= 1) {
					const rule = input.rules[index];
					const replacement = [];
					for (let declarationIndex = 0; declarationIndex < rule.declarations.length; declarationIndex += 1) {
						const declaration = rule.declarations[declarationIndex];
						const old = input.margins.find((item) => item.key === keyFor(rule.canonical, declaration));
						for (let targetIndex = 0; targetIndex < targets.length; targetIndex += 1) {
							const target = targets[targetIndex];
							for (let propertyIndex = 0; propertyIndex < target.properties.length; propertyIndex += 1) {
								const property = target.properties[propertyIndex];
								if (!old.properties.includes(property)) continue;
								old.branches.forEach((branch, branchIndex) => {
									if (old.matches[branchIndex].includes(target.key)) replacement.push(`:is(${branch},:where(${paths.get(target)})){${channel(plan, target, property, "initial")}:${old.id}${old.priority ? "!important" : ""}}`);
								});
							}
						}
					}
					text = text.slice(0, rule.start) + replacement.join("") + text.slice(rule.end);
				}
				return text;
			}).join("");
			output[0].text = `@layer hti-${plan.nonce}-reset{${reset.join("")}}` + plan.layerContext + output[0].text + `@layer hti-${plan.nonce}-source{${plan.layerContext}${baseline}}`;
		} else output[0].text = reset.join("") + output[0].text + helpers.join("");
		{
			const items19 = output;
			for (let index19 = 0; index19 < items19.length; index19++) {
				const item = items19[index19];
				writeDOMProperty(item.style, "textContent", item.text);
			}
		}
	} finally {
		plan.disposed = true;
		plan.targets.length = 0;
		plan.styles.length = 0;
	}
}
function disposeMarginCascade(plan) {
	if (plan) {
		plan.disposed = true;
		plan.targets.length = 0;
		plan.styles.length = 0;
	}
}
// node_modules/html-to-image/es/root-inset-cascade.js
var sides = [
	"left",
	"right",
	"top",
	"bottom"
];
var logicalSides = [
	"inset-block-start",
	"inset-block-end",
	"inset-inline-start",
	"inset-inline-end"
];
var mixedSides = [...sides, ...logicalSides];
var flowProperties = [
	"writing-mode",
	"direction",
	"text-orientation",
	"-webkit-writing-mode",
	"-webkit-text-orientation"
];
var insetShorthands = [
	"inset",
	"inset-inline",
	"inset-block",
	"all"
];
var aliases = [
	...logicalSides,
	"inset-block",
	"inset-inline",
	"all"
];
var allInsets = [
	...sides,
	"inset",
	...aliases
];
var copiedInset = /^(?:left|right|top|bottom|inset(?:-(?:block|inline)(?:-(?:start|end))?)?)$/;
var styleAttribute = /\[\s*(?:[^\]"']*\|)?style(?:\s|[~|^$*]?=|\])/i;
var simpleSelector = /^(?:[a-z][a-z0-9-]*|\*)?(?:[.#][A-Za-z_-][\w-]*)*$/;
var layerRule = /^@layer(?:\s|\{)/i;
var layerName = /^-?[a-z_][\w-]*$/i;
var fixedInset = /^-?\d+(?:\.\d+)?px$/;
function matches(node, selector) {
	return Reflect.apply(Element.prototype.matches, node, [selector]);
}
function styleNodes(root) {
	return copyDOMCollection(Reflect.apply(Element.prototype.querySelectorAll, root, ["style,link[rel~=\"stylesheet\" i]"]));
}
function readDeclaration(owner, style, side, selector, weight, layer) {
	var _a;
	const value = readDOMMethod(style, "getPropertyValue")(side);
	if (!value) return;
	const priority = readDOMMethod(style, "getPropertyPriority")(side);
	const [inline, ...specificity] = weight;
	const order = (_a = layer === null || layer === void 0 ? void 0 : layer.order) !== null && _a !== void 0 ? _a : Number.MAX_SAFE_INTEGER;
	return {
		owner,
		key: rootCascadeKey(selector, side, [(layer === null || layer === void 0 ? void 0 : layer.name) || "", value], priority),
		side,
		value,
		priority,
		rank: [
			Number(Boolean(priority)),
			inline,
			priority ? -order : order,
			...specificity
		]
	};
}
function hasUnresolvedInsets(style) {
	const value = readDOMMethod(style, "getPropertyValue");
	return aliases.some((name) => value(name)) || value("inset") && sides.some((name) => !value(name));
}
function orderedInsets(style) {
	return copyDOMCollection(style).filter((name) => mixedSides.includes(name));
}
function inlineDeclarations(root, owner = root, allowLogical = false) {
	const style = elementStyle(root);
	const value = readDOMMethod(style, "getPropertyValue");
	if (allowLogical ? insetShorthands.some((name) => value(name)) : hasUnresolvedInsets(style)) return;
	return (allowLogical ? orderedInsets(style) : sides).flatMap((side) => {
		const declaration = readDeclaration(owner, style, side, "", [
			1,
			0,
			0,
			0
		]);
		return declaration ? [declaration] : [];
	});
}
function rulesFor(root, owner, rules, scope, layer, keys = /* @__PURE__ */ new Set()) {
	var _a;
	const declarations = [];
	const { layers } = scope;
	for (let index = 0; index < readDOMProperty(rules, "length"); index += 1) {
		const rule = readDOMProperty(rules, index);
		if (readDOMProperty(rule, "type") !== 1) {
			if (!layers || layer || !layerRule.test(readDOMProperty(rule, "cssText"))) return;
			const group = rule;
			const children = readDOMProperty(group, "cssRules");
			const names = children ? [readDOMProperty(group, "name")] : readDOMProperty(rule, "nameList");
			if (!(names === null || names === void 0 ? void 0 : names.length)) return;
			const list = copyDOMCollection(names);
			if (list.some((name) => !layerName.test(name))) return;
			list.forEach((name) => {
				if (!layers.has(name)) layers.set(name, layers.size + 1);
			});
			if (children) {
				const [name] = list;
				const found = rulesFor(root, owner, children, scope, {
					name,
					order: layers.get(name)
				}, keys);
				if (!found) return;
				declarations.push(...found);
			}
			continue;
		}
		const styleRule = rule;
		const selector = readDOMProperty(styleRule, "selectorText");
		if (styleAttribute.test(selector) || ((_a = readDOMProperty(styleRule, "cssRules")) === null || _a === void 0 ? void 0 : _a.length)) return;
		const style = readDOMProperty(styleRule, "style");
		const value = readDOMMethod(style, "getPropertyValue");
		const logical = scope.allowLogical && logicalSides.some((side) => value(side));
		if (logical ? insetShorthands.some((name) => value(name)) : hasUnresolvedInsets(style)) return;
		if (scope.flow && !sameFlow(style, scope.flow, true)) scope.changesFlow = true;
		const group = logical ? sides.some((side) => value(side)) ? mixedSides : logicalSides : sides;
		if (!group.some((side) => value(side))) continue;
		scope.sideGroup = scope.sideGroup && scope.sideGroup !== group ? mixedSides : group;
		if (!simpleSelector.test(selector)) return;
		if (!matches(root, selector)) continue;
		const weight = [
			0,
			(selector.match(/#/g) || []).length,
			(selector.match(/\./g) || []).length,
			Number(/^[a-z]/.test(selector))
		];
		const declared = group === mixedSides ? orderedInsets(style) : group;
		for (let index = 0; index < declared.length; index += 1) {
			const side = declared[index];
			const declaration = readDeclaration(owner, style, side, selector, weight, layer);
			if (!declaration) continue;
			if (keys.has(declaration.key)) return;
			keys.add(declaration.key);
			declarations.push(declaration);
		}
	}
	return declarations;
}
function textRules(root, owner, scope, native) {
	const text = nodeProperty(owner, "textContent") || "";
	if (readDOMProperty(owner, "localName") !== "style" || /@import\b|\\/i.test(text)) return;
	const attribute = readDOMMethod(owner, "getAttribute");
	if (![
		null,
		"",
		"text/css"
	].includes(attribute("type")) || ![
		null,
		"",
		"all"
	].includes(attribute("media"))) return;
	return readRootStyleRules(text, (rules) => {
		if (native && (native.length !== rules.length || copyDOMCollection(rules).some((rule, index) => rule.cssText !== readDOMProperty(native, index).cssText))) return;
		return rulesFor(root, owner, rules, scope);
	});
}
function sameFlow(style, flow, allowMissing = false) {
	const value = readDOMMethod(style, "getPropertyValue");
	return Array.from(flow).every(([name, expected]) => {
		const declared = value(name);
		return declared === expected || !declared && (allowMissing || name.startsWith("-webkit-"));
	});
}
function insetAliasPlan(computed, clone, flow) {
	if (!sameFlow(clone, flow)) return;
	const value = readDOMMethod(computed, "getPropertyValue");
	const mode = flow.get("writing-mode") || "";
	const x = ["left", "right"];
	const y = ["top", "bottom"];
	const axes = mode === "horizontal-tb" ? [y, x] : /^vertical-(rl|lr)$/.test(mode) ? [x, y] : void 0;
	if (!axes) return;
	let aliases = [/* @__PURE__ */ new Map()];
	for (let index = 0; index < axes.length; index += 1) {
		const pair = axes[index];
		const logical = logicalSides.slice(index * 2, index * 2 + 2);
		const candidates = [pair, [pair[1], pair[0]]].filter((order) => order.every((side, i) => {
			const name = logical[i];
			const inset = value(name);
			return inset && inset === value(side) && value(name.replace("inset-", "padding-")) === value("padding-" + side);
		}));
		if (!candidates.length) return;
		aliases = aliases.flatMap((mapping) => candidates.map((order) => {
			const candidate = new Map(mapping);
			order.forEach((side, i) => candidate.set(logical[i], side));
			return candidate;
		}));
	}
	return {
		aliases,
		flow
	};
}
function winners(declarations, aliases) {
	const result = /* @__PURE__ */ new Map();
	declarations.forEach((item) => {
		const side = (aliases === null || aliases === void 0 ? void 0 : aliases.get(item.side)) || item.side;
		const previous = result.get(side);
		const difference = previous && item.rank.map((value, index) => value - previous.rank[index]).find((value) => value !== 0);
		if (!difference || difference > 0) result.set(side, item);
	});
	return result;
}
function retainedInsetChanges(cascades, declarations, authored, root) {
	let agreed;
	for (let index = 0; index < cascades.length; index += 1) {
		const { aliases, sourceWinners } = cascades[index];
		const final = winners(declarations, aliases);
		const changes = /* @__PURE__ */ new Map();
		sourceWinners.forEach((old, side) => {
			const winner = final.get(side);
			if (winner && winner.owner === old.owner && winner.key === old.key) {
				if (old.owner !== root || !authored.some((item) => item.side === side)) changes.set(side, old.priority);
			}
		});
		const previous = agreed;
		if (previous && (previous.size !== changes.size || Array.from(changes).some(([side, priority]) => previous.get(side) !== priority))) return void 0;
		agreed = changes;
	}
	return agreed;
}
function overlaps(root, rules, original, scope, nested = false) {
	return copyDOMCollection(rules).some((rule) => {
		var _a;
		const type = readDOMProperty(rule, "type");
		if (type === 3 || ((_a = scope.layers) === null || _a === void 0 ? void 0 : _a.size) && type !== 1 && layerRule.test(readDOMProperty(rule, "cssText"))) return true;
		const group = readDOMProperty(rule, "cssRules");
		if ((group === null || group === void 0 ? void 0 : group.length) && overlaps(root, group, original, scope, true)) return true;
		const styleRule = rule;
		const style = readDOMProperty(styleRule, "style");
		if (!style) return false;
		const value = readDOMMethod(style, "getPropertyValue");
		const priority = readDOMMethod(style, "getPropertyPriority");
		return (scope.sideGroup !== sides ? allInsets.some((name) => value(name)) : Array.from(original.values()).some(({ side, priority: importance, rank }) => !rank[1] && [
			side,
			"inset",
			...aliases
		].some((name) => value(name) && (!importance || priority(name))))) && (nested || type !== 1 || matches(root, readDOMProperty(styleRule, "selectorText")));
	});
}
function clearRootInsetProperties(style) {
	const remove = readDOMMethod(style, "removeProperty");
	remove("inset");
	remove("inset-block");
	remove("inset-inline");
}
function prepareRetainedInsets(source, clone, children, options, computed) {
	var _a, _b, _c;
	const task = getTask(options);
	const owner = nodeProperty(source, "ownerDocument");
	const sourceInline = inlineDeclarations(source, clone);
	const hasCloneHooks = Boolean(options.onClone || options.onCloneNode || ((_a = options.plugins) === null || _a === void 0 ? void 0 : _a.some(({ transformClone }) => transformClone)));
	if (!task || nodeRoot(source) !== owner || ((_b = options.style) === null || _b === void 0 ? void 0 : _b.cssText) != null || !sourceInline || sourceInline.some(({ priority }) => !priority) || sourceInline.length > 0 && hasCloneHooks) return;
	try {
		const sheets = /* @__PURE__ */ new Set();
		const value = readDOMMethod(computed, "getPropertyValue");
		const flow = new Map(flowProperties.map((name) => [name, value(name)]));
		const scope = {
			layers: hasCloneHooks ? void 0 : /* @__PURE__ */ new Map(),
			allowLogical: true,
			flow,
			sideGroup: sourceInline.length ? sides : void 0
		};
		const declarations = [...sourceInline];
		for (let index = 0; index < children.length; index += 1) {
			const child = children[index];
			const original = task.getCloneSource(child);
			if (!original || readDOMProperty(original, "localName") !== "style" || nodeProperty(original, "textContent") !== nodeProperty(child, "textContent")) return;
			const sheet = readDOMProperty(original, "sheet");
			if (!sheet || readDOMProperty(sheet, "disabled")) return;
			const found = textRules(source, child, scope, readDOMProperty(sheet, "cssRules"));
			if (!found) return;
			sheets.add(sheet);
			declarations.push(...found);
		}
		const layered = Boolean((_c = scope.layers) === null || _c === void 0 ? void 0 : _c.size);
		const sideGroup = scope.sideGroup || sides;
		const style = elementStyle(clone);
		const mixed = sideGroup === mixedSides;
		let aliasPlan;
		if (mixed || hasCloneHooks && sideGroup === logicalSides) {
			if (layered || scope.changesFlow || sourceInline.length || mixed && (!declarations.some(({ side }) => side.startsWith("inset-")) || !declarations.some(({ side }) => !side.startsWith("inset-")))) return;
			aliasPlan = insetAliasPlan(computed, style, flow);
			if (!aliasPlan) return;
		}
		const cascades = ((aliasPlan === null || aliasPlan === void 0 ? void 0 : aliasPlan.aliases) || [void 0]).map((aliases) => ({
			aliases,
			sourceWinners: winners(declarations, aliases)
		}));
		if (cascades.some(({ sourceWinners }) => !sourceWinners.size || Array.from(sourceWinners.values()).some(({ value }) => !fixedInset.test(value)))) return;
		const external = [...copyDOMCollection(readDOMProperty(owner, "styleSheets")), ...readDOMProperty(owner, "adoptedStyleSheets") || []];
		const logical = sideGroup !== sides;
		if (logical && (layered || cascades.some(({ sourceWinners }) => Array.from(sourceWinners.values()).every(({ value }) => parseFloat(value) === 0)))) return;
		if (layered || logical) {
			const retained = Array.from(sheets);
			const ordered = external.filter((sheet) => sheets.has(sheet));
			if (retained.length !== ordered.length || retained.some((sheet, index) => {
				const media = readDOMProperty(readDOMProperty(sheet, "media"), "mediaText").trim().toLowerCase();
				return sheet !== ordered[index] || media !== "" && media !== "all";
			})) return;
		}
		if (external.some((sheet) => !sheets.has(sheet) && !readDOMProperty(sheet, "disabled") && overlaps(source, readDOMProperty(sheet, "cssRules"), cascades[0].sourceWinners, scope))) return;
		const baseline = copyDOMCollection(style).filter((name) => copiedInset.test(name)).map((name) => ({
			name,
			value: readDOMMethod(style, "getPropertyValue")(name),
			priority: readDOMMethod(style, "getPropertyPriority")(name)
		}));
		clearRootInsetProperties(style);
		return {
			layered,
			sideGroup,
			flow: aliasPlan === null || aliasPlan === void 0 ? void 0 : aliasPlan.flow,
			cascades,
			sourceInline,
			baseline
		};
	} catch (_d) {
		return;
	}
}
function finishRetainedInsets(plan, root) {
	if (!plan) return;
	const style = elementStyle(root);
	const set = readDOMMethod(style, "setProperty");
	try {
		const { flow } = plan;
		const hasAliases = flow !== void 0;
		const authored = inlineDeclarations(root, root, hasAliases);
		const logical = plan.sideGroup !== sides;
		const scope = {
			layers: plan.layered ? /* @__PURE__ */ new Map() : void 0,
			allowLogical: logical,
			flow,
			sideGroup: plan.sideGroup
		};
		const sheets = styleNodes(root).map((sheet) => textRules(root, sheet, scope));
		const declarations = authored && sheets.every((sheet) => sheet !== void 0) ? [
			...sheets.flatMap((sheet) => sheet || []),
			...plan.sourceInline.filter(({ side }) => !authored.some((item) => item.side === side)),
			...authored
		] : void 0;
		if (authored && declarations && scope.sideGroup === plan.sideGroup && (!logical || hasAliases || !authored.length) && (!flow || !scope.changesFlow && sameFlow(style, flow)) && (!(plan.layered || logical) || declarations.every(({ value }) => value === "auto" || fixedInset.test(value)))) {
			const changes = retainedInsetChanges(plan.cascades, declarations, authored, root);
			if (changes) {
				changes.forEach((priority, side) => set(side, "auto", priority));
				return;
			}
		}
	} catch (_a) {}
	const authored = new Set(copyDOMCollection(style));
	const restored = plan.baseline.filter(({ name }) => !authored.has(name)).map(({ name, value, priority }) => `${name}:${value}${priority ? " !important" : ""};`).join("");
	if (restored) writeDOMProperty(style, "cssText", restored + readDOMProperty(style, "cssText"));
}
// node_modules/html-to-image/es/content-visibility.js
var cv = "content-visibility";
var contain = "contain";
var html$1 = "http://www.w3.org/1999/xhtml";
function elements(root) {
	const result = [];
	const pending = [root];
	while (pending.length) {
		const node = pending.pop();
		if (nodeProperty(node, "nodeType") === Node.ELEMENT_NODE) result.push(node);
		const children = [];
		let child = nodeProperty(node, "firstChild");
		while (child) {
			children.push(child);
			child = nodeProperty(child, "nextSibling");
		}
		for (let i = children.length - 1; i >= 0; i -= 1) pending.push(children[i]);
	}
	return result;
}
function property(style, name) {
	return readDOMMethod(style, "getPropertyValue")(name).trim().toLowerCase();
}
function markActiveContents(nodes, candidates, plan) {
	var _a;
	const check = (_a = Object.getOwnPropertyDescriptor(Element.prototype, "checkVisibility")) === null || _a === void 0 ? void 0 : _a.value;
	if (typeof check !== "function") return;
	const descendantVisible = /* @__PURE__ */ new WeakMap();
	for (let i = nodes.length - 1; i >= 0; i -= 1) {
		const node = nodes[i];
		const descendant = descendantVisible.get(node) === true;
		if (candidates.has(node)) plan.sources.set(node, descendant);
		let optionRead = false;
		const options = { get contentVisibilityAuto() {
			optionRead = true;
			return true;
		} };
		let visible = false;
		try {
			visible = Boolean(Reflect.apply(check, node, [options])) && optionRead;
		} catch (_b) {}
		if (i && (descendant || visible)) {
			const parent = nodeProperty(node, "parentElement");
			if (parent) descendantVisible.set(parent, true);
		}
	}
}
/** Synchronous source reads only; the returned plan owns no source nodes. */
function prepareContentVisibility(source) {
	const plan = {
		sources: /* @__PURE__ */ new WeakMap(),
		targets: [],
		nonce: Math.random().toString(36).slice(2),
		disposed: false
	};
	const nodes = elements(source);
	const candidates = /* @__PURE__ */ new Set();
	for (let i = 0; i < nodes.length; i += 1) {
		const node = nodes[i];
		if (elementProperty(node, "namespaceURI") !== html$1) continue;
		try {
			const view = readDOMProperty(nodeProperty(node, "ownerDocument"), "defaultView");
			if (!view) continue;
			const style = readDOMMethod(view, "getComputedStyle")(node);
			if (property(style, cv) === "auto" && !["none", "contents"].includes(property(style, "display"))) candidates.add(node);
		} catch (_a) {}
	}
	if (candidates.size) markActiveContents(nodes, candidates, plan);
	return plan;
}
/** Bind after internal style copying, before onCloneNode; do not seed styles. */
function bindContentVisibility(plan, source, clone, selected) {
	if (!plan || plan.disposed || !plan.sources.get(source) || elementProperty(clone, "namespaceURI") !== html$1 || !elementStyle(clone)) return;
	plan.targets.push(clone);
}
function skeleton(text) {
	if (text.includes("\\")) return;
	let plain = "", quote = "", comment = false;
	for (let i = 0; i < text.length; i += 1) {
		const char = text[i], next = text[i + 1];
		if (comment) {
			plain += " ";
			if (char === "*" && next === "/") {
				comment = false;
				plain += " ";
				i += 1;
			}
			continue;
		}
		if (quote) {
			plain += " ";
			if (char === quote) quote = "";
			continue;
		}
		if (char === "/" && next === "*") {
			comment = true;
			plain += "  ";
			i += 1;
			continue;
		}
		if (char === "\"" || char === "'") {
			quote = char;
			plain += " ";
			continue;
		}
		plain += char;
	}
	if (quote || comment || plain.includes("@") || /\[[^\]]*\bstyle\b|\battr\s*\(\s*style\b/i.test(plain)) return;
	return plain;
}
function branches(selector) {
	const plain = skeleton(selector);
	if (plain == null) return;
	const result = [];
	let start = 0, round = 0, square = 0;
	for (let i = 0; i <= plain.length; i += 1) {
		const char = plain[i];
		if (char === "(") round += 1;
		if (char === ")") round -= 1;
		if (char === "[") square += 1;
		if (char === "]") square -= 1;
		if (char === "," && !round && !square || i === plain.length) {
			const value = selector.slice(start, i).trim();
			if (!value) return;
			result.push(value);
			start = i + 1;
		}
	}
	return round || square ? void 0 : result;
}
function parseSheet(node) {
	try {
		return parseLiteralSheet(node);
	} catch (_a) {
		return;
	}
}
function parseLiteralSheet(node) {
	const text = nodeProperty(node, "textContent") || "";
	const plain = skeleton(text);
	if (plain == null) return;
	const media = readDOMMethod(node, "getAttribute")("media") || "";
	const type = readDOMMethod(node, "getAttribute")("type") || "";
	if (media && media.toLowerCase() !== "all" || type && type.toLowerCase() !== "text/css") return;
	const marks = [];
	for (let i = 0; i < plain.length; i += 1) if (plain[i] === "{" || plain[i] === "}") marks.push(i);
	if (marks.length % 2) return;
	const xml = new DOMParser().parseFromString("<svg xmlns=\"http://www.w3.org/2000/svg\"/>", "image/svg+xml");
	const parser = readDOMMethod(xml, "createElementNS")("http://www.w3.org/2000/svg", "style");
	writeDOMProperty(parser, "textContent", text);
	readDOMMethod(readDOMProperty(xml, "documentElement"), "appendChild")(parser);
	try {
		const sheet = readDOMProperty(parser, "sheet");
		if (!sheet || readDOMProperty(readDOMProperty(sheet, "cssRules"), "length") !== marks.length / 2) return;
		const rules = [];
		let previous = 0;
		for (let n = 0; n < marks.length; n += 2) {
			const open = marks[n], close = marks[n + 1];
			if (plain[open] !== "{" || plain[close] !== "}") return;
			const parsed = readDOMProperty(readDOMProperty(sheet, "cssRules"), n / 2);
			if (readDOMProperty(parsed, "type") !== 1) return;
			const css = readDOMProperty(parsed, "style");
			if (property(css, "all")) return;
			const selectors = branches(text.slice(previous, open).trim());
			if (!selectors) return;
			const declarations = [];
			let start = open + 1, round = 0, square = 0;
			for (let i = start; i <= close; i += 1) {
				const char = plain[i];
				if (char === "(") round += 1;
				if (char === ")") round -= 1;
				if (char === "[") square += 1;
				if (char === "]") square -= 1;
				if ((char !== ";" || round || square) && i !== close) continue;
				const colon = plain.indexOf(":", start);
				if (colon >= start && colon < i) {
					const field = plain.slice(start, colon).trim().toLowerCase();
					if (field === "all") return;
					if (field === cv || field === contain) {
						const rawValue = plain.slice(colon + 1, i).trim();
						const priority = /!\s*important\s*$/i.test(rawValue) ? "important" : "";
						const value = rawValue.replace(/!\s*important\s*$/i, "").trim().toLowerCase();
						if (field === cv && ![
							"auto",
							"visible",
							"hidden"
						].includes(value) || field === contain && !withAutoContainment(value)) return;
						declarations.push({
							start,
							end: char === ";" ? i + 1 : i,
							field,
							value,
							priority
						});
					}
				}
				start = i + 1;
			}
			if (round || square || [cv, contain].some((field) => Boolean(property(css, field)) !== declarations.some((d) => d.field === field))) return;
			if (declarations.length && readDOMProperty(parsed, "selectorText").includes("::")) return;
			rules.push({
				end: close + 1,
				branches: selectors,
				declarations
			});
			previous = close + 1;
		}
		if (plain.slice(previous).trim()) return;
		return {
			node,
			text,
			rules
		};
	} finally {
		readDOMMethod(parser, "remove")();
	}
}
function finalSheets(root) {
	const result = [];
	const nodes = elements(root);
	for (let i = 0; i < nodes.length; i += 1) {
		const node = nodes[i];
		const local = elementProperty(node, "localName").toLowerCase();
		if (local === "link") {
			if ((readDOMMethod(node, "getAttribute")("rel") || "").toLowerCase().split(/\s+/).includes("stylesheet")) return;
		}
		if (local === "style") {
			const parsed = parseSheet(node);
			if (!parsed) return;
			result.push(parsed);
		}
	}
	return result;
}
function targetPath(root, target) {
	const parts = [];
	let node = target;
	while (node !== root) {
		const parent = nodeProperty(node, "parentElement");
		if (!parent) return;
		const children = elementProperty(parent, "children");
		let found = -1;
		for (let i = 0; i < readDOMProperty(children, "length"); i += 1) if (readDOMProperty(children, i) === node) found = i + 1;
		if (found < 0) return;
		parts.unshift(found);
		node = parent;
	}
	return "*|*:root > *|foreignObject > *|*:nth-child(1)" + parts.map((part) => ` > *|*:nth-child(${part})`).join("");
}
function withAutoContainment(value) {
	const expanded = value === "strict" ? "size layout style paint" : value === "content" ? "layout style paint" : value;
	const tokens = !expanded || expanded === "none" ? [] : expanded.split(/\s+/);
	if (tokens.some((token) => ![
		"size",
		"inline-size",
		"layout",
		"style",
		"paint"
	].includes(token)) || tokens.includes("size") && tokens.includes("inline-size")) return;
	const result = /* @__PURE__ */ new Set([
		...tokens,
		"layout",
		"style",
		"paint"
	]);
	return [
		"size",
		"inline-size",
		"layout",
		"style",
		"paint"
	].filter((token) => result.has(token)).join(" ");
}
var privateDeclarations = (field, value, priority, prefix) => {
	const important = priority ? " !important" : "";
	return field === cv ? `${prefix}v:${value === "auto" ? "visible" : value}${important};${prefix}s:var(${prefix}${value === "auto" ? "a" : "c"})${important};` : `${prefix}c:${value || "none"}${important};${prefix}a:${withAutoContainment(value)}${important};`;
};
/** After all hooks/resources: lower only proven active targets, using native cascade. */
function finishContentVisibility(plan, root) {
	var _a;
	if (!plan || plan.disposed) return;
	try {
		const contains = (_a = Object.getOwnPropertyDescriptor(Node.prototype, "contains")) === null || _a === void 0 ? void 0 : _a.value;
		if (typeof contains !== "function" || !plan.targets.length) return;
		const targets = plan.targets.filter((target) => Reflect.apply(contains, root, [target]));
		if (!targets.length) return;
		const sheets = finalSheets(root);
		if (!sheets) return;
		const inline = targets.map((target) => {
			const style = elementStyle(target);
			return {
				target,
				style,
				visibility: property(style, cv),
				containment: property(style, contain),
				cvPriority: readDOMMethod(style, "getPropertyPriority")(cv),
				containPriority: readDOMMethod(style, "getPropertyPriority")(contain)
			};
		});
		if (inline.some((value) => property(value.style, "all") || value.visibility && ![
			"auto",
			"visible",
			"hidden"
		].includes(value.visibility) || !withAutoContainment(value.containment))) return;
		const relevant = sheets.filter((sheet) => sheet.rules.some((rule) => rule.declarations.length));
		if (!relevant.length) {
			inline.forEach((value) => {
				if (value.visibility !== "auto") return;
				readDOMMethod(value.style, "setProperty")(cv, "visible", value.cvPriority);
				readDOMMethod(value.style, "setProperty")(contain, withAutoContainment(value.containment), value.containPriority);
			});
			return;
		}
		const nonce = `--hti-cv-${plan.nonce}-`;
		if ((nodeProperty(root, "textContent") || "").includes(nonce) || elements(root).some((node) => {
			const attrs = elementProperty(node, "attributes");
			for (let i = 0; i < readDOMProperty(attrs, "length"); i += 1) if ((nodeProperty(readDOMProperty(attrs, i), "nodeValue") || "").includes(nonce)) return true;
			return false;
		})) return;
		const paths = targets.map((target) => targetPath(root, target));
		if (paths.some((path) => !path)) return;
		const prefixes = targets.map((_, index) => `${nonce}${index}-`);
		const output = relevant.map((sheet) => {
			const edits = [];
			sheet.rules.forEach((rule) => {
				const restores = [];
				rule.declarations.forEach((declaration) => {
					edits.push({
						start: declaration.start,
						end: declaration.end,
						text: prefixes.map((prefix) => privateDeclarations(declaration.field, declaration.value, declaration.priority, prefix)).join("")
					});
					restores.push(sheet.text.slice(declaration.start, declaration.end).trim().replace(/;?$/, ";"));
				});
				if (restores.length) edits.push({
					start: rule.end,
					end: rule.end,
					text: `${rule.branches.map((branch) => `${branch}:not(:where(${paths.join(",")}))`).join(",")}{${restores.join("")}}`
				});
			});
			let text = sheet.text;
			edits.sort((a, b) => b.start - a.start).forEach((edit) => {
				text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
			});
			return {
				node: sheet.node,
				text
			};
		});
		const defaults = paths.map((path, index) => {
			const prefix = prefixes[index];
			return `:where(${path}){${prefix}v:visible;${prefix}c:none;${prefix}a:layout style paint;${prefix}s:var(${prefix}c);${cv}:var(${prefix}v);${contain}:var(${prefix}s)}`;
		}).join("");
		output[0].text = defaults + output[0].text;
		output.forEach((sheet) => writeDOMProperty(sheet.node, "textContent", sheet.text));
		inline.forEach((value, index) => {
			readDOMMethod(value.style, "removeProperty")(cv);
			readDOMMethod(value.style, "removeProperty")(contain);
			((value.visibility ? privateDeclarations(cv, value.visibility, value.cvPriority, prefixes[index]) : "") + (value.containment ? privateDeclarations(contain, value.containment, value.containPriority, prefixes[index]) : "")).split(";").filter(Boolean).forEach((pair) => {
				const colon = pair.indexOf(":");
				const priority = / !important$/.test(pair) ? "important" : "";
				readDOMMethod(value.style, "setProperty")(pair.slice(0, colon), pair.slice(colon + 1).replace(/ !important$/, ""), priority);
			});
		});
	} finally {
		disposeContentVisibility(plan);
	}
}
function disposeContentVisibility(plan) {
	if (plan) {
		plan.disposed = true;
		plan.targets.length = 0;
	}
}
// node_modules/html-to-image/es/root-layout.js
function insetDescendants(clone) {
	const descendants = copyDOMCollection(Reflect.apply(Element.prototype.querySelectorAll, clone, ["style,link[rel~=\"stylesheet\" i],[style*=\"fixed\" i]"]));
	return {
		styleNodes: descendants.filter((node) => ["style", "link"].includes(elementProperty(node, "localName"))),
		fixed: descendants.filter((node) => {
			var _a;
			return ((_a = elementProperty(node, "namespaceURI") === "http://www.w3.org/1999/xhtml" ? elementStyle(node) : readDOMProperty(node, "style")) === null || _a === void 0 ? void 0 : _a.position) === "fixed";
		})
	};
}
function normalizeRootInsets(source, clone, computed, options, fixedHooks, fractionalFixed) {
	const value = readDOMMethod(computed, "getPropertyValue");
	const tag = elementProperty(source, "localName");
	if (!["absolute", "relative"].includes(value("position")) || !/^(block|flow-root|flex|grid)$/.test(value("display")) || /^(html|body|canvas|iframe|img|video|input|select|textarea|embed|object)$/.test(tag) || value("transform") !== "none" || [
		"translate",
		"rotate",
		"scale"
	].some((name) => !["", "none"].includes(value(name))) || ![
		"left",
		"right",
		"top",
		"bottom"
	].some((side) => Math.abs(parseFloat(value(side))) > 0)) return;
	const box = fixedOriginBox(source);
	if (!box || !readDOMProperty(box, "width") || !readDOMProperty(box, "height")) return;
	const animations = Element.prototype.getAnimations;
	if (animations && Reflect.apply(animations, source, []).length) return;
	const { styleNodes, fixed } = insetDescendants(clone);
	if (styleNodes.length) return fixed.length || ![
		"left",
		"top",
		"width",
		"height"
	].every((key) => Number.isInteger(readDOMProperty(box, key))) ? void 0 : prepareRetainedInsets(source, clone, styleNodes, options, computed);
	if (fixedHooks && fixed.length) {
		if (fixedHooks.baseline.size !== fixed.length || fixed.some((node) => !fixedHooks.baseline.has(node))) return;
		fixedHooks.root = {
			layout: fixedLayoutKey(elementStyle(clone)),
			sourceBox: fixedOriginBoxKey(box)
		};
		return;
	}
	rebaseRootInsets(clone, fixed.length ? externalFixedOffsets(source, clone, fixed, box, options, void 0, fractionalFixed) : []);
}
function finishFixedHookInsets(hooks, source, clone, options) {
	const root = hooks.root;
	try {
		if (!root) return;
		const current = fixedOriginBox(source);
		if (!current || root.sourceBox !== fixedOriginBoxKey(current) || root.layout !== fixedLayoutKey(elementStyle(clone))) return;
		const { styleNodes, fixed } = insetDescendants(clone);
		if (styleNodes.length) return;
		rebaseRootInsets(clone, externalFixedOffsets(source, clone, fixed, current, options, hooks.baseline, hooks.fractional));
	} finally {
		hooks.root = void 0;
		hooks.baseline.clear();
	}
}
function rebaseRootInsets(clone, offsets) {
	if (!offsets) return;
	offsets.forEach(({ style, left, top }) => {
		clearRootInsetProperties(style);
		const set = readDOMMethod(style, "setProperty");
		set("left", `${left}px`);
		set("top", `${top}px`);
	});
	clearRootInsetProperties(elementStyle(clone));
}
/**
* Record the source's leading adjoining-margin chain before clone callbacks.
* This is deliberately limited to ordinary horizontal block flow. It is not a
* layout engine: unknown formatting boundaries stop the child walk, while the
* copied inline root margin baseline is reset before user transforms. Retained
* author important rules may still win; this does not override their cascade.
*/
function prepareRootLayout(source, options, documentViewport, allowFractionalFixed = false) {
	const margins = /* @__PURE__ */ new WeakMap();
	const targets = /* @__PURE__ */ new Map([[source, [
		"margin-top",
		"margin-right",
		"margin-bottom",
		"margin-left"
	]]]);
	const cache = /* @__PURE__ */ new WeakMap();
	const empty = /* @__PURE__ */ new WeakMap();
	const sourceDocument = nodeProperty(source, "ownerDocument");
	const view = readDOMProperty(sourceDocument, "defaultView") || window;
	const computed = (node, pseudo) => readDOMMethod(view, "getComputedStyle")(node, pseudo);
	const facts = (node, sourceStyle) => {
		const saved = cache.get(node);
		if (saved) return saved;
		const style = sourceStyle !== null && sourceStyle !== void 0 ? sourceStyle : computed(node);
		const value = (name) => readDOMMethod(style, "getPropertyValue")(name);
		const zero = (name) => parseFloat(value(name)) === 0;
		const display = value("display");
		const position = value("position");
		let parent = getStyleParent(node);
		let parentDisplay = "";
		while (parent) {
			parentDisplay = readDOMMethod(computed(parent), "getPropertyValue")("display");
			if (parentDisplay !== "contents") break;
			parent = getStyleParent(parent);
		}
		const item = /^(inline-)?(flex|grid)$/.test(parentDisplay);
		const pseudoContent = (selector) => readDOMMethod(computed(node, selector), "getPropertyValue")("content");
		const result = {
			block: elementProperty(node, "namespaceURI") === "http://www.w3.org/1999/xhtml" && !elementProperty(node, "shadowRoot") && elementProperty(node, "localName") !== "slot" && display === "block" && value("writing-mode") === "horizontal-tb" && value("clear") === "none",
			inFlow: display !== "none" && value("float") === "none" && !/^(absolute|fixed)$/.test(position),
			boundary: item || /^(fieldset|legend|button|img|canvas|video|iframe|embed|object|input|select|textarea)$/.test(elementProperty(node, "localName")) || /flex|grid|flow-root|inline-block|table/.test(display) || value("float") !== "none" || /^(absolute|fixed)$/.test(position) || value("overflow-x") !== "visible" || value("overflow-y") !== "visible" || value("contain") !== "none" || !["", "normal"].includes(value("container-type")) || !["", "visible"].includes(value("content-visibility")) || !["", "auto"].includes(value("column-count")) || !["", "auto"].includes(value("column-width")) || !["", "none"].includes(value("column-span")),
			pseudo: [pseudoContent("::before"), pseudoContent("::after")].some((content) => content !== "none" && content !== "normal"),
			whiteSpace: value("white-space"),
			marginTop: parseFloat(value("margin-top")),
			marginBottom: parseFloat(value("margin-bottom")),
			topEdges: zero("border-top-width") && zero("padding-top"),
			bottomEdges: zero("border-bottom-width") && zero("padding-bottom"),
			throughHeight: zero("min-height") && (value("height") === "auto" || zero("height")),
			item
		};
		cache.set(node, result);
		return result;
	};
	const textBarrier = (node, parent) => {
		if (nodeProperty(node, "nodeType") !== Node.TEXT_NODE) return false;
		const text = nodeProperty(node, "textContent") || "";
		return text.trim() !== "" || text !== "" && parent.whiteSpace !== "normal";
	};
	const through = (node) => {
		const pending = [{
			node,
			visited: false
		}];
		while (pending.length) {
			const frame = pending.pop();
			if (empty.has(frame.node)) continue;
			const f = facts(frame.node);
			if (!f.block || f.boundary || f.pseudo || !f.topEdges || !f.bottomEdges || !f.throughHeight) {
				empty.set(frame.node, false);
				continue;
			}
			const children = nodeProperty(frame.node, "childNodes");
			if (!frame.visited) pending.push({
				node: frame.node,
				visited: true
			});
			let result = true;
			for (let i = 0; i < readDOMProperty(children, "length"); i += 1) {
				const child = readDOMProperty(children, i);
				if (textBarrier(child, f)) {
					result = false;
					break;
				}
				if (nodeProperty(child, "nodeType") !== Node.ELEMENT_NODE) continue;
				const element = child;
				if (!facts(element).inFlow) continue;
				if (frame.visited) result = result && empty.get(element) === true;
				else pending.push({
					node: element,
					visited: false
				});
			}
			if (frame.visited || !result) empty.set(frame.node, result);
		}
		return empty.get(node) === true;
	};
	const connect = (node, edge) => {
		const f = facts(node);
		const margin = edge === "top" ? f.marginTop : f.marginBottom;
		if (Number.isFinite(margin) && margin !== 0) {
			margins.set(node, Object.assign(Object.assign({}, margins.get(node)), { [edge]: true }));
			const values = targets.get(node) || [];
			const property = edge === "top" ? "margin-top" : "margin-bottom";
			if (!values.includes(property)) values.push(property);
			targets.set(node, values);
		}
	};
	const scan = (sourceRoot) => {
		const pending = [sourceRoot];
		while (pending.length) {
			const node = pending.pop();
			const f = facts(node);
			if (!f.block || f.boundary || f.pseudo || !f.topEdges) continue;
			const children = nodeProperty(node, "childNodes");
			for (let i = 0; i < readDOMProperty(children, "length"); i += 1) {
				const child = readDOMProperty(children, i);
				if (textBarrier(child, f)) break;
				if (nodeProperty(child, "nodeType") !== Node.ELEMENT_NODE) continue;
				const element = child;
				const childFacts = facts(element);
				if (!childFacts.inFlow) continue;
				if (!childFacts.block) break;
				connect(element, "top");
				pending.push(element);
				if (!through(element)) break;
				connect(element, "bottom");
			}
		}
	};
	const rootStyle = computed(source);
	const root = facts(source, rootStyle);
	if (source !== readDOMProperty(sourceDocument, "documentElement")) scan(source);
	const cascade = prepareMarginCascade(source, Array.from(targets).map(([node, properties]) => ({
		source: node,
		properties
	})));
	targets.clear();
	const fractionalFixed = allowFractionalFixed && !documentViewport && allowsExternalFixedOffsets(options) && (options.onClone || options.onCloneNode) ? /* @__PURE__ */ new Map() : void 0;
	return {
		margins,
		documentViewport,
		independentRoot: root.item && root.block,
		nestedBlockSize: {
			ends: /* @__PURE__ */ new WeakMap(),
			roots: new WeakSet([source])
		},
		cascade,
		visibility: prepareContentVisibility(source),
		fixedHooks: !documentViewport && (options.onClone || options.onCloneNode) && !options.includeStyleProperties && !options.stylePropertiesForNode && !options.fontEmbedCSS && ["absolute", "relative"].includes(readDOMMethod(rootStyle, "getPropertyValue")("position")) && allowsExternalFixedOffsets(options) ? {
			baseline: /* @__PURE__ */ new Map(),
			fractional: fractionalFixed
		} : void 0,
		fractionalFixed
	};
}
function normalizeRootLayout(plan, source, clone, isRoot) {
	bindMarginStyle(plan.cascade, source, clone);
	const edges = plan.margins.get(source);
	if (!isRoot && !edges) return;
	const style = elementStyle(clone);
	if (!style) return;
	const set = (property, value) => readDOMMethod(style, "setProperty")(property, value);
	if (edges) {
		const value = (name) => readDOMMethod(style, "getPropertyValue")(name);
		const priority = (name) => readDOMMethod(style, "getPropertyPriority")(name);
		const preserved = [];
		let ambiguous = false;
		let retainEndAliases = false;
		["top", "bottom"].forEach((edge) => {
			if (edges[edge]) return;
			const physical = `margin-${edge}`;
			const logical = `margin-block-${edge === "top" ? "start" : "end"}`;
			const physicalValue = value(physical);
			const logicalValue = value(logical);
			if (physicalValue && logicalValue && (physicalValue !== logicalValue || priority(physical) !== priority(logical))) {
				if (priority(physical) === priority(logical)) {
					ambiguous = true;
					return;
				}
				retainEndAliases = true;
				return;
			}
			const property = physicalValue ? physical : logical;
			if (value(property)) preserved.push({
				property: physical,
				value: value(property),
				priority: priority(property)
			});
		});
		if (!ambiguous) {
			if (!retainEndAliases || edges.top) readDOMMethod(style, "removeProperty")("margin-block-start");
			if (!retainEndAliases || edges.bottom) readDOMMethod(style, "removeProperty")("margin-block-end");
			preserved.forEach((item) => readDOMMethod(style, "setProperty")(item.property, item.value, item.priority));
			const properties = [];
			if (edges.top) properties.push("margin-top");
			if (edges.bottom) properties.push("margin-bottom");
			const deferred = bindMarginTarget(plan.cascade, source, clone, properties);
			if (retainEndAliases && !deferred) {
				properties.forEach((property) => readDOMMethod(style, "removeProperty")(property));
				writeDOMProperty(style, "cssText", properties.map((property) => `${property}:0px;`).join("") + readDOMProperty(style, "cssText"));
			} else properties.forEach((property) => {
				if (deferred) readDOMMethod(style, "removeProperty")(property);
				else set(property, "0px");
			});
		}
	}
	if (isRoot) {
		[
			"block-start",
			"block-end",
			"inline-start",
			"inline-end"
		].forEach((edge) => readDOMMethod(style, "removeProperty")(`margin-${edge}`));
		if (bindMarginTarget(plan.cascade, source, clone, [
			"margin-top",
			"margin-right",
			"margin-bottom",
			"margin-left"
		])) readDOMMethod(style, "removeProperty")("margin");
		else set("margin", "0px");
		if (plan.independentRoot) set("display", "flow-root");
	}
}
// node_modules/html-to-image/es/inline-style-priority.js
function prepareInlineStylePriority(text, document) {
	if (!(text === null || text === void 0 ? void 0 : text.includes("!"))) return void 0;
	const probe = document.createElement("div").style;
	probe.cssText = text;
	const important = new Set(copyDOMCollection(probe).filter((name) => probe.getPropertyPriority(name) === "important"));
	if (!important.size) return void 0;
	probe.cssText = "";
	return {
		important,
		copied: /* @__PURE__ */ new Set(),
		probe
	};
}
function hasInlinePriority(plan, name) {
	return plan.important.has(name) || plan.important.has("all") && !name.startsWith("--") && name !== "direction" && name !== "unicode-bidi";
}
function recordCopiedInlineStyle(plan, name, value) {
	plan.probe.cssText = "";
	plan.probe.setProperty(name, value);
	copyDOMCollection(plan.probe).forEach((property) => plan.copied.add(property));
}
function restoreCopiedInlinePriority(plan, style) {
	plan.copied.forEach((name) => {
		if (hasInlinePriority(plan, name)) style.setProperty(name, style.getPropertyValue(name), "important");
	});
}
function clearInlineStylePriority(plan) {
	plan.probe.cssText = "";
	plan.copied.clear();
	plan.important.clear();
}
// node_modules/html-to-image/es/webkit-scrollbar-raster.js
function supportsScrollbarReadback() {
	return supportedSafari272() && /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform) && typeof VideoFrame === "function";
}
async function decodeAtSize(image, source, width, height, options) {
	if (image.naturalWidth === width && image.naturalHeight === height) return image;
	const xml = decodeURIComponent(source.slice(source.indexOf(",") + 1));
	const svg = new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
	if (svg.namespaceURI !== "http://www.w3.org/2000/svg") return void 0;
	svg.setAttribute("width", String(width));
	svg.setAttribute("height", String(height));
	return createImage(await svgToDataURL(svg), options);
}
async function readScrollbarPixels(image, source, width, height, options) {
	if (typeof VideoFrame !== "function") return void 0;
	let frame;
	try {
		const resized = await decodeAtSize(image, source, width, height, options);
		if (!resized) return void 0;
		frame = new VideoFrame(resized, {
			timestamp: 0,
			alpha: "keep"
		});
		if (frame.codedWidth !== width || frame.codedHeight !== height) return void 0;
		const pixels = new Uint8ClampedArray(width * height * 4);
		await frame.copyTo(pixels, {
			format: "RGBA",
			layout: [{
				offset: 0,
				stride: width * 4
			}]
		});
		return new ImageData(pixels, width, height);
	} catch (_a) {
		return;
	} finally {
		frame === null || frame === void 0 || frame.close();
	}
}
function isOpaqueScrollbarRaster(context) {
	try {
		const { width, height } = context.canvas;
		const pixels = context.getImageData(0, 0, width, height).data;
		for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) return false;
		return true;
	} catch (_a) {
		return false;
	}
}
// node_modules/html-to-image/es/clone-scrollbars.js
var parts = [
	"scrollbar",
	"scrollbar-thumb",
	"scrollbar-track",
	"scrollbar-track-piece",
	"scrollbar-button",
	"scrollbar-corner",
	"resizer"
];
function isUnpaintedCompositedScrollbar(source, style, view, isDocumentViewport) {
	const document = readDOMProperty(source, "ownerDocument");
	const body = readDOMProperty(document, "body");
	if (!body || source === body || readDOMMethod(source, "getRootNode")() !== document || readDOMProperty(style, "visibility") !== "visible" || readDOMProperty(style, "resize") !== "none") return false;
	if (!isDocumentViewport) {
		for (let element = source; element !== body; element = readDOMProperty(element, "parentElement")) if (!element || readDOMProperty(element, "namespaceURI") !== "http://www.w3.org/1999/xhtml" || readDOMProperty(element, "assignedSlot") || readDOMProperty(element, "shadowRoot")) return false;
	}
	if (readDOMProperty(body, "shadowRoot")) return false;
	const border = (name) => parseFloat(readDOMMethod(style, "getPropertyValue")(name));
	const occupied = (axis, start, end) => {
		if (isDocumentViewport) return readDOMProperty(view, `inner${axis}`) !== readDOMProperty(source, `client${axis}`);
		const borders = [border(start), border(end)];
		return !borders.every(Number.isInteger) || readDOMProperty(source, `offset${axis}`) - readDOMProperty(source, `client${axis}`) !== borders[0] + borders[1];
	};
	if (!readDOMProperty(source, "clientWidth") || !readDOMProperty(source, "clientHeight") || occupied("Width", "border-left-width", "border-right-width") || occupied("Height", "border-top-width", "border-bottom-width")) return false;
	const pseudo = readDOMMethod(view, "getComputedStyle")(source, "::-webkit-scrollbar");
	const wouldReserve = (size, overflow, axis) => {
		const length = readDOMProperty(pseudo, size);
		return length.endsWith("px") && parseFloat(length) >= 1 && ["auto", "scroll"].includes(readDOMProperty(style, overflow)) && readDOMProperty(source, `scroll${axis}`) > readDOMProperty(source, `client${axis}`);
	};
	return readDOMProperty(pseudo, "display") !== "none" && (wouldReserve("width", "overflowY", "Height") || wouldReserve("height", "overflowX", "Width"));
}
function freezeScrollbarPresence(source, clone, sourceStyle) {
	if (!sourceStyle) return;
	const style = readDOMProperty(clone, "style");
	const border = (name) => parseFloat(readDOMMethod(sourceStyle, "getPropertyValue")(name)) || 0;
	[[
		"overflowX",
		"scrollWidth",
		"clientWidth",
		"offsetHeight",
		"clientHeight",
		"border-top-width",
		"border-bottom-width"
	], [
		"overflowY",
		"scrollHeight",
		"clientHeight",
		"offsetWidth",
		"clientWidth",
		"border-left-width",
		"border-right-width"
	]].forEach(([overflow, extent, client, offset, crossClient, start, end]) => {
		if (readDOMProperty(style, overflow) !== "auto") return;
		if (readDOMProperty(source, extent) <= readDOMProperty(source, client)) return;
		if (readDOMProperty(source, offset) - readDOMProperty(source, crossClient) - Math.ceil(border(start) + border(end)) > 0) writeDOMProperty(style, overflow, "scroll");
	});
}
async function cloneScrollbarStyles(source, clone, options, selected, isDocumentViewport = false) {
	var _a;
	const style = readDOMProperty(clone, "style");
	if (!style || (selected === null || selected === void 0 ? void 0 : selected.length) === 0 || !["auto", "scroll"].some((value) => readDOMProperty(style, "overflowX") === value || readDOMProperty(style, "overflowY") === value) || readDOMProperty(style, "scrollbarWidth") === "none") return;
	const view = readDOMProperty(readDOMProperty(source, "ownerDocument"), "defaultView") || window;
	const supports = readDOMMethod(readDOMProperty(view, "CSS"), "supports");
	if (!supports("selector(::-webkit-scrollbar)")) return;
	if (readDOMProperty(style, "scrollbarWidth") && readDOMProperty(style, "scrollbarWidth") !== "auto" || readDOMProperty(style, "scrollbarColor") && readDOMProperty(style, "scrollbarColor") !== "auto") return;
	if (!selected && !options.onClone && !options.onCloneNode && !((_a = options.plugins) === null || _a === void 0 ? void 0 : _a.some((plugin) => plugin.transformClone)) && !Object.keys(options.style || {}).length && supports("-webkit-touch-callout", "none") && supports("scrollbar-width", "none") && isUnpaintedCompositedScrollbar(source, style, view, isDocumentViewport)) {
		writeDOMProperty(style, "scrollbarWidth", "none");
		return;
	}
	const rules = [];
	const id = uuid();
	const cache = scrollbarCache(options);
	let authoredRules;
	try {
		authoredRules = await scrollbarRules(source, clone, id, options, cache, selected);
	} finally {
		if (!getTask(options)) cache.release();
	}
	if (authoredRules) rules.push(authoredRules);
	else parts.forEach((part) => {
		const computed = readDOMMethod(view, "getComputedStyle")(source, `::-webkit-${part}`);
		const painted = readDOMProperty(computed, "backgroundImage") !== "none" || ![
			"rgba(0, 0, 0, 0)",
			"transparent",
			""
		].includes(readDOMProperty(computed, "backgroundColor")) || readDOMProperty(computed, "boxShadow") !== "none" || [readDOMProperty(computed, "width"), readDOMProperty(computed, "height")].some((value) => value && value !== "auto") || readDOMProperty(computed, "display") === "none" || [
			"top",
			"right",
			"bottom",
			"left"
		].some((side) => parseFloat(readDOMMethod(computed, "getPropertyValue")(`border-${side}-width`)) > 0);
		if (!readDOMProperty(computed, "length") || !painted) return;
		const text = getStyleProperties(computed, selected).filter((name) => {
			const value = readDOMMethod(computed, "getPropertyValue")(name);
			return name === "width" || name === "height" ? value !== "auto" : name === "background-color" ? !["transparent", "rgba(0, 0, 0, 0)"].includes(value) : name === "background-image" || name === "box-shadow" ? value !== "none" : name === "display" && value === "none";
		}).filter((name) => !selected || selected.includes(name)).map((name) => `${name}:${readDOMMethod(computed, "getPropertyValue")(name)};`).join("");
		if (!text) return;
		rules.push(`:where(.${id})::-webkit-${part}{${text}}`);
	});
	if (!rules.length) return;
	readDOMMethod(readDOMProperty(clone, "classList"), "add")(id);
	const task = getTask(options);
	if (task) {
		let insetScrollbarShadow = false;
		if (supportsScrollbarReadback() && (!selected || selected.includes("box-shadow"))) try {
			const computed = readDOMMethod(view, "getComputedStyle");
			const track = computed(source, "::-webkit-scrollbar-track");
			insetScrollbarShadow = /\binset\b/.test(readDOMProperty(track, "boxShadow")) && readDOMProperty(computed(source, "::-webkit-scrollbar"), "display") !== "none";
		} catch (_b) {}
		task.addClonedStyle(rules.join("\n"), `.${id}`, insetScrollbarShadow);
	} else {
		const sheet = readDOMMethod(readDOMProperty(clone, "ownerDocument"), "createElement")("style");
		writeDOMProperty(sheet, "textContent", rules.join("\n"));
		readDOMMethod(clone, "append")(sheet);
	}
	return id;
}
var stylesheetCaches = /* @__PURE__ */ new WeakMap();
var stylesheetRoots = /* @__PURE__ */ new WeakMap();
function scrollbarCache(options) {
	const task = getTask(options);
	const existing = task && stylesheetCaches.get(task);
	if (existing) return existing;
	const signal = (task === null || task === void 0 ? void 0 : task.context.signal) || options.signal || new AbortController().signal;
	const cache = {
		signal,
		closed: false,
		remote: /* @__PURE__ */ new Map(),
		decoded: /* @__PURE__ */ new Map(),
		parsed: /* @__PURE__ */ new Map(),
		warned: /* @__PURE__ */ new Set(),
		release: () => {
			cache.closed = true;
			cache.remote.clear();
			cache.decoded.clear();
			cache.parsed.clear();
			cache.warned.clear();
			signal.removeEventListener("abort", cache.release);
			if (task && stylesheetCaches.get(task) === cache) stylesheetCaches.delete(task);
		}
	};
	signal.addEventListener("abort", cache.release, { once: true });
	if (task) stylesheetCaches.set(task, cache);
	return cache;
}
function beginScrollbarStyleScope(options) {
	const task = getTask(options);
	if (!task) return () => {};
	stylesheetRoots.set(task, (stylesheetRoots.get(task) || 0) + 1);
	return () => {
		var _a;
		const remaining = (stylesheetRoots.get(task) || 1) - 1;
		if (remaining > 0) stylesheetRoots.set(task, remaining);
		else {
			stylesheetRoots.delete(task);
			(_a = stylesheetCaches.get(task)) === null || _a === void 0 || _a.release();
		}
	};
}
function checkStylesheetCache(cache) {
	if (cache.signal.aborted) throw cache.signal.reason;
	if (cache.closed) throw new Error("Scrollbar stylesheet snapshot was released");
}
function takeSheetSnapshot(sheet, base, encoding, active = /* @__PURE__ */ new Set(), live = true) {
	const href = readDOMProperty(sheet, "href");
	const value = {
		href,
		base: href || base,
		encoding,
		media: readDOMProperty(readDOMProperty(sheet, "media"), "mediaText"),
		disabled: readDOMProperty(sheet, "disabled")
	};
	if (active.has(sheet)) return Object.assign(Object.assign({}, value), { rules: [] });
	active.add(sheet);
	try {
		value.rules = takeRulesSnapshot(readDOMProperty(sheet, "cssRules"), value.base, encoding, active, live);
	} catch (error) {
		value.unreadable = error instanceof Error ? error.message : String(error);
	} finally {
		active.delete(sheet);
	}
	return value;
}
function takeRulesSnapshot(rules, base, encoding, active, live) {
	return copyDOMCollection(rules).map((rule) => {
		const type = readDOMProperty(rule, "type");
		if (type === CSSRule.STYLE_RULE) {
			const styleRule = rule;
			const style = readDOMProperty(styleRule, "style");
			return {
				kind: "style",
				selector: readDOMProperty(styleRule, "selectorText"),
				declarations: takeDeclarations(style),
				rules: readDOMProperty(styleRule, "cssRules") ? takeRulesSnapshot(readDOMProperty(styleRule, "cssRules"), base, encoding, active, live) : []
			};
		}
		if (type === CSSRule.IMPORT_RULE) {
			const imported = rule;
			const child = live ? readDOMProperty(imported, "styleSheet") : void 0;
			return {
				kind: "import",
				href: readDOMProperty(imported, "href"),
				layer: readDOMProperty(imported, "layerName"),
				supports: readDOMProperty(imported, "supportsText"),
				media: readDOMProperty(readDOMProperty(imported, "media"), "mediaText"),
				sheet: child ? takeSheetSnapshot(child, base, encoding, active, true) : void 0
			};
		}
		if (type === 0 && hasDOMProperty("style", rule)) return {
			kind: "declarations",
			declarations: takeDeclarations(readDOMProperty(rule, "style"))
		};
		const text = readDOMProperty(rule, "cssText");
		if (hasDOMProperty("cssRules", rule)) return {
			kind: "group",
			head: text.slice(0, text.indexOf("{")),
			condition: type === CSSRule.MEDIA_RULE ? "media" : type === CSSRule.SUPPORTS_RULE ? "supports" : void 0,
			text: type === CSSRule.MEDIA_RULE ? readDOMProperty(rule, "conditionText") : type === CSSRule.SUPPORTS_RULE ? readDOMProperty(rule, "conditionText") : void 0,
			rules: takeRulesSnapshot(readDOMProperty(rule, "cssRules"), base, encoding, active, live)
		};
		return {
			kind: "text",
			text
		};
	});
}
function takeDeclarations(style) {
	return copyDOMCollection(style).map((name) => ({
		name,
		value: readDOMMethod(style, "getPropertyValue")(name),
		priority: readDOMMethod(style, "getPropertyPriority")(name)
	}));
}
function hasRelativeStyleURL(value) {
	let relative = false;
	rewriteSVGStyleURLs(value, (url) => {
		if (!url.startsWith("#")) try {
			new URL(url);
		} catch (_a) {
			relative = true;
		}
	});
	return relative;
}
function remoteStylesheet(url, loader, cache) {
	let pending = cache.remote.get(url);
	if (!pending) {
		pending = (async () => {
			const blob = await loader.load(url, "stylesheet");
			checkStylesheetCache(cache);
			return {
				blob,
				base: loader.responseURL(url, "stylesheet")
			};
		})();
		cache.remote.set(url, pending);
	}
	return pending;
}
function decodedStylesheet(url, encoding, loader, cache) {
	const key = JSON.stringify([url, encoding]);
	let pending = cache.decoded.get(key);
	if (!pending) {
		pending = (async () => {
			const { blob, base } = await remoteStylesheet(url, loader, cache);
			const decoded = await decodeStylesheet(blob, encoding, cache.signal);
			checkStylesheetCache(cache);
			return Object.assign(Object.assign({}, decoded), { base });
		})();
		cache.decoded.set(key, pending);
	}
	return pending;
}
async function decodeStylesheet(blob, encoding, signal) {
	if (signal.aborted) throw signal.reason;
	let onAbort = () => {};
	const aborted = new Promise((_resolve, reject) => {
		onAbort = () => reject(signal.reason);
		signal.addEventListener("abort", onAbort, { once: true });
	});
	try {
		return await Promise.race([decodeCSS(blob, blob.type, encoding), aborted]);
	} finally {
		signal.removeEventListener("abort", onAbort);
	}
}
async function parseRemoteStylesheet(url, encoding, ownedDocument, loader, cache) {
	const key = JSON.stringify([url, encoding]);
	let pending = cache.parsed.get(key);
	if (!pending) {
		pending = (async () => {
			const decoded = await decodedStylesheet(url, encoding, loader, cache);
			const parserDocument = readDOMMethod(readDOMProperty(ownedDocument, "implementation"), "createHTMLDocument")();
			const parser = readDOMMethod(parserDocument, "createElement")("style");
			writeDOMProperty(parser, "textContent", decoded.text);
			readDOMMethod(readDOMProperty(parserDocument, "head"), "append")(parser);
			try {
				const sheet = readDOMProperty(parser, "sheet");
				if (!sheet) throw new Error("Stylesheet parser did not create a CSS sheet");
				return takeSheetSnapshot(sheet, decoded.base, decoded.encoding, /* @__PURE__ */ new Set(), false);
			} finally {
				readDOMMethod(parser, "remove")();
			}
		})();
		cache.parsed.set(key, pending);
	}
	return pending;
}
async function scrollbarRules(source, clone, id, options, cache, selected) {
	const root = readDOMMethod(source, "getRootNode")();
	const document = readDOMProperty(source, "ownerDocument");
	const sheets = root === document ? copyDOMCollection(readDOMProperty(document, "styleSheets")) : copyDOMCollection(readDOMMethod(root, "querySelectorAll")("style,link")).map((node) => readDOMProperty(node, "sheet")).filter((sheet) => !!sheet);
	sheets.push(...copyDOMCollection(readDOMProperty(root, "adoptedStyleSheets") || []));
	const base = readDOMProperty(source, "baseURI");
	const encoding = readDOMProperty(document, "characterSet");
	const snapshots = sheets.map((sheet) => takeSheetSnapshot(sheet, base, encoding));
	const ownedDocument = readDOMProperty(clone, "ownerDocument");
	const view = readDOMProperty(document, "defaultView") || window;
	const loader = getResourceLoader(options);
	const active = /* @__PURE__ */ new Set();
	let matched = false;
	const report = (url, error) => {
		checkStylesheetCache(cache);
		if (error instanceof ResourceResolverError) throw error;
		if (cache.warned.has(url)) return;
		cache.warned.add(url);
		loader.reportFailure(url, "stylesheet", error, "omit", { prefix: "Native scrollbar stylesheet could not be fully read: " });
	};
	const mediaMatches = (media) => !media || readDOMProperty(readDOMMethod(view, "matchMedia")(media), "matches");
	const supports = (condition) => readDOMMethod(readDOMProperty(view, "CSS"), "supports")(condition) || readDOMMethod(readDOMProperty(view, "CSS"), "supports")(`(${condition})`);
	const selectorsFor = (text) => splitCssList(text).flatMap((selector) => {
		const marker = scrollbarMarker(selector);
		if (!marker) return [];
		let prefix = selector.slice(0, marker.offset) || "*";
		if (/\s$|[>+~]$/.test(prefix)) prefix += "*";
		try {
			if (!readDOMMethod(source, "matches")(prefix)) return [];
		} catch (_a) {
			return [];
		}
		return [`:is(:where(.${id}),${prefix}:not(*))${selector.slice(marker.offset)}`];
	});
	const needsFinalBase = (rules, parent = "") => rules.some((rule) => {
		var _a;
		if (rule.kind === "style") {
			const selector = parent ? resolveNestedSelector(rule.selector, parent) : rule.selector;
			return selectorsFor(selector).length > 0 && rule.declarations.some(({ value }) => hasRelativeStyleURL(value)) || needsFinalBase(rule.rules, selector);
		}
		if (rule.kind === "declarations") return selectorsFor(parent).length > 0 && rule.declarations.some(({ value }) => hasRelativeStyleURL(value));
		if (rule.kind === "group") {
			if (rule.condition === "media" && !mediaMatches(rule.text || "")) return false;
			if (rule.condition === "supports" && !supports(rule.text || "")) return false;
			return needsFinalBase(rule.rules, parent);
		}
		if (rule.kind !== "import" || rule.supports && !supports(rule.supports) || !mediaMatches(rule.media)) return false;
		if ((_a = rule.sheet) === null || _a === void 0 ? void 0 : _a.href) return false;
		try {
			new URL(rule.href);
			return false;
		} catch (_b) {
			return true;
		}
	});
	const needsEncoding = (rules) => rules.some((rule) => {
		var _a, _b;
		if (rule.kind === "style") return needsEncoding(rule.rules);
		if (rule.kind === "group") {
			if (rule.condition === "media" && !mediaMatches(rule.text || "")) return false;
			if (rule.condition === "supports" && !supports(rule.text || "")) return false;
			return needsEncoding(rule.rules);
		}
		if (rule.kind !== "import" || rule.supports && !supports(rule.supports) || !mediaMatches(rule.media) || ((_a = rule.sheet) === null || _a === void 0 ? void 0 : _a.disabled) || rule.sheet && !mediaMatches(rule.sheet.media)) return false;
		return !((_b = rule.sheet) === null || _b === void 0 ? void 0 : _b.rules) || needsEncoding(rule.sheet.rules);
	});
	const visit = async (rules, ruleBase, charset, parent = "") => {
		const values = [];
		for (let index = 0; index < rules.length; index++) {
			checkStylesheetCache(cache);
			const rule = rules[index];
			if (rule.kind === "style" || rule.kind === "declarations") {
				const selector = rule.kind === "declarations" ? parent : parent ? resolveNestedSelector(rule.selector, parent) : rule.selector;
				const selectors = selectorsFor(selector);
				const declarations = rule.declarations.filter(({ name }) => !selected || selected.includes(name)).map(({ name, value, priority }) => {
					return `${name}:${rewriteSVGStyleURLs(value, (url) => {
						if (url.startsWith("#")) return void 0;
						try {
							return new URL(url, ruleBase).href;
						} catch (_a) {
							return;
						}
					})}${priority ? "!" + priority : ""};`;
				}).join("");
				if (selectors.length && declarations) {
					matched = true;
					values.push(`${selectors.join(",")}{${declarations}}`);
				}
				if (rule.kind === "style" && rule.rules.length) {
					const css = await visit(rule.rules, ruleBase, charset, selector);
					if (css) values.push(css);
				}
			} else if (rule.kind === "import") {
				if (rule.supports && !supports(rule.supports) || !mediaMatches(rule.media)) continue;
				let href;
				try {
					href = new URL(rule.href, ruleBase).href;
				} catch (error) {
					report(rule.href, error);
					continue;
				}
				const sheet = rule.sheet || {
					href,
					base: href,
					encoding: charset,
					media: "",
					disabled: false
				};
				const css = await visitSheet(sheet, charset);
				values.push(rule.layer != null ? `@layer ${rule.layer}{${css}}` : css);
			} else if (rule.kind === "group") {
				if (rule.condition === "media" && !mediaMatches(rule.text || "")) continue;
				if (rule.condition === "supports" && !supports(rule.text || "")) continue;
				const css = await visit(rule.rules, ruleBase, charset, parent);
				if (css) values.push(rule.condition ? css : `${rule.head}{${css}}`);
			} else if (rule.text.startsWith("@layer ")) values.push(rule.text);
		}
		return values.join("\n");
	};
	const visitSheet = async (snapshot, inheritedEncoding = snapshot.encoding) => {
		if (snapshot.disabled || !mediaMatches(snapshot.media)) return "";
		if (snapshot.href && active.has(snapshot.href)) return "";
		let sheet = Object.assign(Object.assign({}, snapshot), { encoding: inheritedEncoding });
		try {
			if (!sheet.rules) {
				if (!sheet.href) throw new Error(sheet.unreadable || "Unreadable native stylesheet has no resource URL");
				sheet = await parseRemoteStylesheet(sheet.href, sheet.encoding, ownedDocument, loader, cache);
			} else if (sheet.href && needsEncoding(sheet.rules)) {
				const response = await decodedStylesheet(sheet.href, inheritedEncoding, loader, cache);
				sheet = Object.assign(Object.assign({}, sheet), {
					base: response.base,
					encoding: response.encoding
				});
			} else if (sheet.href && needsFinalBase(sheet.rules)) {
				const response = await remoteStylesheet(sheet.href, loader, cache);
				sheet = Object.assign(Object.assign({}, sheet), { base: response.base });
			}
		} catch (error) {
			report(snapshot.href || snapshot.base, error);
			return "";
		}
		checkStylesheetCache(cache);
		if (active.has(sheet.base)) return "";
		active.add(sheet.base);
		try {
			return await visit(sheet.rules || [], sheet.base, sheet.encoding);
		} finally {
			active.delete(sheet.base);
		}
	};
	const result = [];
	for (let index = 0; index < snapshots.length; index++) result.push(await visitSheet(snapshots[index]));
	return matched ? result.join("\n") : "";
}
function scrollbarMarker(selector) {
	let quote = "", bracket = 0, escaped = false;
	for (let offset = 0; offset < selector.length; offset++) {
		const char = selector[offset];
		if (escaped) {
			escaped = false;
			continue;
		}
		if (char === String.fromCharCode(92)) {
			escaped = true;
			continue;
		}
		if (quote) {
			if (char === quote) quote = "";
			continue;
		}
		if (char === "\"" || char === "'") {
			quote = char;
			continue;
		}
		if (char === "[") bracket++;
		if (char === "]") bracket--;
		if (bracket || !selector.startsWith("::-webkit-", offset)) continue;
		const part = parts.find((name) => {
			const end = offset + 10 + name.length;
			return selector.startsWith(name, offset + 10) && (end === selector.length || selector[end] === ":");
		});
		if (part) return {
			offset,
			part
		};
	}
}
// node_modules/html-to-image/es/clone-node.js
function createCloneDocument(source) {
	const copy = readDOMMethod(readDOMProperty(source, "implementation"), "createHTMLDocument")();
	const base = Reflect.apply(readDOMProperty(copy, "createElement"), copy, ["base"]);
	writeDOMProperty(base, "href", readDOMProperty(source, "baseURI"));
	readDOMMethod(readDOMProperty(copy, "head"), "append")(base);
	return copy;
}
async function cloneCanvasElement(canvas, options) {
	const dataURL = readDOMMethod(canvas, "toDataURL")();
	if (dataURL === "data:,") return readDOMMethod(canvas, "cloneNode")(false);
	return createImage(dataURL, options);
}
async function cloneVideoElement(video, options) {
	var _a;
	const poster = readDOMProperty(video, "poster");
	const currentSrc = readDOMProperty(video, "currentSrc");
	const ready = readDOMProperty(video, "readyState");
	const width = readDOMProperty(video, "videoWidth");
	const height = readDOMProperty(video, "videoHeight");
	const hasCurrentData = ready >= readDOMProperty(video, "HAVE_CURRENT_DATA");
	if (!poster && (ready === readDOMProperty(video, "HAVE_NOTHING") || currentSrc && hasCurrentData && width === 0 && height === 0)) return createImage(readDOMMethod(readDOMMethod(document, "createElement")("canvas"), "toDataURL")(), options);
	if (currentSrc || readDOMProperty(video, "srcObject") && hasCurrentData && width > 0 && height > 0 && (!poster || !readDOMProperty(video, "paused") || readDOMProperty(readDOMProperty(video, "played"), "length") > 0)) {
		const encodeFrame = (frame, readFrequently = false) => {
			const canvas = readDOMMethod(document, "createElement")("canvas");
			const context = readDOMMethod(canvas, "getContext");
			const ctx = readFrequently ? context("2d", { willReadFrequently: true }) : context("2d");
			if (readFrequently && !ctx) return "";
			writeDOMProperty(canvas, "width", width);
			writeDOMProperty(canvas, "height", height);
			ctx === null || ctx === void 0 || ctx.drawImage(frame, 0, 0, width, height);
			return readDOMMethod(canvas, "toDataURL")();
		};
		return createImage((_a = freezeVideoRaster(video, options, encodeFrame)) !== null && _a !== void 0 ? _a : encodeFrame(video), options);
	}
	const dataURL = await resourceToDataURL(poster, getMimeType(poster), options, "image", "reject");
	try {
		return await createImage(dataURL, options);
	} catch (error) {
		if (dataURL) getResourceLoader(options).reportFailure(poster, "image", error, "reject", { reason: "decode" });
		throw error;
	}
}
async function cloneIFrameElement(iframe, options, targetDocument, resolveSymbols) {
	let sourceBody = null;
	try {
		sourceBody = readOptionalDOMProperty(readDOMProperty(iframe, "contentDocument"), "body") || null;
	} catch (_a) {}
	if (sourceBody) {
		const body = await cloneNode(sourceBody, options, true, resolveSymbols, targetDocument);
		const viewport = readDOMMethod(targetDocument, "createElement")("div");
		readDOMMethod(viewport, "appendChild")(body);
		return viewport;
	}
	return readDOMMethod(targetDocument, "importNode")(iframe, false);
}
async function cloneSingleNode(node, options, targetDocument, resolveSymbols, isRoot) {
	if (isInstanceOfElement(node, HTMLCanvasElement)) return readDOMMethod(targetDocument, "adoptNode")(await cloneCanvasElement(node, options));
	if (isInstanceOfElement(node, HTMLVideoElement)) return readDOMMethod(targetDocument, "adoptNode")(await cloneVideoElement(node, options));
	if (isInstanceOfElement(node, HTMLIFrameElement)) return cloneIFrameElement(node, options, targetDocument, resolveSymbols);
	const copy = readDOMMethod(targetDocument, "importNode")(node, false);
	if (isInstanceOfElement(node, HTMLImageElement)) {
		const image = copy;
		writeDOMProperty(image, "src", readDOMProperty(node, "src"));
		rememberResponsiveImage(node, image, options, isRoot);
	} else if (isInstanceOfElement(node, SVGImageElement)) {
		const href = getSVGReference(node);
		if (href) try {
			readDOMMethod(copy, "setAttribute")("href", new URL(href, readDOMProperty(node, "baseURI")).href);
			readDOMMethod(copy, "removeAttributeNS")("http://www.w3.org/1999/xlink", "href");
		} catch (_a) {}
	}
	return copy;
}
var isSlotElement = (node) => readDOMProperty(node, "tagName") != null && readDOMProperty(node, "tagName").toUpperCase() === "SLOT";
async function cloneChildren(nativeNode, clonedNode, options, targetDocument, resolveSymbols, rootLayout) {
	var _a;
	let children;
	if (isSlotElement(nativeNode) && readDOMProperty(nativeNode, "assignedNodes")) {
		const assigned = readDOMMethod(nativeNode, "assignedNodes")();
		children = toArray(assigned.length ? assigned : readDOMProperty(nativeNode, "childNodes"));
	} else if (isInstanceOfElement(nativeNode, HTMLIFrameElement)) return clonedNode;
	else children = toArray(readDOMProperty((_a = readDOMProperty(nativeNode, "shadowRoot")) !== null && _a !== void 0 ? _a : nativeNode, "childNodes"));
	if (children.length === 0 || isInstanceOfElement(nativeNode, HTMLVideoElement)) return clonedNode;
	await children.reduce((deferred, child) => deferred.then(() => cloneNode(child, options, false, resolveSymbols, targetDocument, rootLayout)).then((clonedChild) => {
		if (clonedChild) readDOMMethod(clonedNode, "appendChild")(clonedChild);
	}), Promise.resolve());
	return clonedNode;
}
function cloneCSSStyle(nativeNode, clonedNode, options, selected, isRoot) {
	const targetStyle = readDOMProperty(clonedNode, "style");
	if (!targetStyle) return;
	const sourceStyle = readDOMMethod(readDOMProperty(readDOMProperty(nativeNode, "ownerDocument"), "defaultView") || window, "getComputedStyle")(nativeNode);
	const priority = prepareInlineStylePriority(Reflect.apply(Element.prototype.getAttribute, nativeNode, ["style"]), readDOMProperty(clonedNode, "ownerDocument"));
	try {
		if (readDOMProperty(sourceStyle, "cssText") && selected == null) {
			writeDOMProperty(targetStyle, "cssText", readDOMProperty(sourceStyle, "cssText"));
			writeDOMProperty(targetStyle, "transformOrigin", readDOMProperty(sourceStyle, "transformOrigin"));
			if (priority) copyDOMCollection(targetStyle).forEach((name) => recordCopiedInlineStyle(priority, name, readDOMMethod(targetStyle, "getPropertyValue")(name)));
		} else {
			let inheritedStyle;
			const task = getTask(options);
			const parent = isRoot ? null : getStyleParent(nativeNode);
			getStyleProperties(sourceStyle, selected).forEach((name) => {
				let value = readDOMMethod(sourceStyle, "getPropertyValue")(name);
				if (selected == null && parent && name.startsWith("--") && !(priority && hasInlinePriority(priority, name))) {
					if (task) {
						if (value === task.getInheritedStyleValue(parent, name)) return;
					} else {
						inheritedStyle || (inheritedStyle = readDOMMethod(readDOMProperty(readDOMProperty(nativeNode, "ownerDocument"), "defaultView") || window, "getComputedStyle")(parent));
						if (value === readDOMMethod(inheritedStyle, "getPropertyValue")(name)) return;
					}
				}
				if (name === "display" && value === "inline" && isInstanceOfElement(nativeNode, HTMLIFrameElement)) value = "block";
				if (name === "d" && readDOMMethod(clonedNode, "getAttribute")("d")) value = `path(${readDOMMethod(clonedNode, "getAttribute")("d")})`;
				readDOMMethod(targetStyle, "setProperty")(name, value, readDOMMethod(sourceStyle, "getPropertyPriority")(name));
				if (priority) recordCopiedInlineStyle(priority, name, value);
			});
		}
		if (priority) restoreCopiedInlinePriority(priority, targetStyle);
	} finally {
		if (priority) clearInlineStylePriority(priority);
	}
	cloneFragmentedBlockSize(nativeNode, clonedNode, sourceStyle, selected, isRoot);
	return sourceStyle;
}
function restoreScrollbarBox(nativeNode, clonedNode, sourceStyle, selected) {
	const targetStyle = readDOMProperty(clonedNode, "style");
	if (readDOMProperty(sourceStyle, "boxSizing") === "content-box" && [
		"auto",
		"scroll",
		"hidden"
	].some((value) => readDOMProperty(sourceStyle, "overflowX") === value || readDOMProperty(sourceStyle, "overflowY") === value)) {
		const px = (name) => parseFloat(readDOMMethod(sourceStyle, "getPropertyValue")(name)) || 0;
		const restore = (dimension, offset, start, end) => {
			const horizontal = readDOMProperty(sourceStyle, "writingMode") === "horizontal-tb";
			const logical = dimension === "width" ? horizontal ? "inline-size" : "block-size" : horizontal ? "block-size" : "inline-size";
			if (selected && !selected.includes(dimension) && !selected.includes(logical)) return;
			const axis = dimension === "width" ? "overflow-y" : "overflow-x";
			const targetOverflow = readDOMMethod(targetStyle, "getPropertyValue")(axis) || readDOMMethod(targetStyle, "getPropertyValue")(logical === "inline-size" ? "overflow-block" : "overflow-inline");
			const keepsStableGutter = targetOverflow === "hidden" && logical === "inline-size" && readDOMMethod(sourceStyle, "getPropertyValue")("scrollbar-gutter").includes("stable");
			if (targetOverflow !== readDOMMethod(sourceStyle, "getPropertyValue")(axis) && !keepsStableGutter) return;
			const used = parseFloat(readDOMMethod(sourceStyle, "getPropertyValue")(dimension));
			if (!Number.isFinite(used) || !Number.isFinite(offset)) return;
			const edges = px(`padding-${start}`) + px(`padding-${end}`) + px(`border-${start}-width`) + px(`border-${end}-width`);
			const gutter = offset - Math.round(used + edges);
			if (gutter <= 0) return;
			const property = selected && !selected.includes(dimension) ? logical : dimension;
			readDOMMethod(targetStyle, "removeProperty")(property);
			readDOMMethod(targetStyle, "setProperty")(property, `${used + gutter}px`);
		};
		restore("width", readDOMProperty(nativeNode, "offsetWidth"), "left", "right");
		restore("height", readDOMProperty(nativeNode, "offsetHeight"), "top", "bottom");
	}
}
function cloneInputValue(nativeNode, clonedNode) {
	if (isInstanceOfElement(nativeNode, HTMLTextAreaElement)) writeDOMProperty(clonedNode, "textContent", readDOMProperty(nativeNode, "value"));
	if (isInstanceOfElement(nativeNode, HTMLInputElement)) readDOMMethod(clonedNode, "setAttribute")("value", readDOMProperty(nativeNode, "value"));
}
function cloneOptionSelection(nativeNode, clonedNode) {
	if (isInstanceOfElement(nativeNode, HTMLOptionElement)) {
		if (readDOMProperty(nativeNode, "selected")) readDOMMethod(clonedNode, "setAttribute")("selected", "");
		else readDOMMethod(clonedNode, "removeAttribute")("selected");
	}
}
function normalizeClipPathURLs(value, sourceDocument) {
	return value.replace(/url\(\s*(?:(["'])(.*?)\1|([^'"\s)]+))\s*\)/gi, (original, _quote, quoted, bare) => {
		const reference = quoted !== null && quoted !== void 0 ? quoted : bare;
		if (!reference || reference.startsWith("#")) return original;
		try {
			const target = new URL(reference, readDOMProperty(sourceDocument, "baseURI"));
			if (!target.hash) return original;
			const source = new URL(readDOMProperty(sourceDocument, "URL"));
			source.hash = "";
			const fragment = target.hash;
			target.hash = "";
			return target.href === source.href ? `url(${fragment})` : original;
		} catch (_a) {
			return original;
		}
	});
}
function cloneClipPathReferences(nativeNode, clonedNode) {
	var _a;
	const sourceDocument = readDOMProperty(nativeNode, "ownerDocument");
	const attribute = readDOMMethod(clonedNode, "getAttribute")("clip-path");
	if (attribute && /url\(/i.test(attribute)) {
		const normalized = normalizeClipPathURLs(attribute, sourceDocument);
		if (normalized !== attribute) readDOMMethod(clonedNode, "setAttribute")("clip-path", normalized);
	}
	const style = readDOMProperty(clonedNode, "style");
	const value = (_a = readOptionalDOMMethod(style, "getPropertyValue")) === null || _a === void 0 ? void 0 : _a("clip-path");
	if (value === null || value === void 0 ? void 0 : value.includes("url(")) {
		const normalized = normalizeClipPathURLs(value, sourceDocument);
		if (normalized !== value) readDOMMethod(style, "setProperty")("clip-path", normalized, readDOMMethod(style, "getPropertyPriority")("clip-path"));
	}
}
async function decorate(nativeNode, clonedNode, options, isRoot, rootLayout) {
	var _a, _b;
	if (isInstanceOfElement(clonedNode, Element)) {
		const selected = options.stylePropertiesForNode ? options.stylePropertiesForNode(nativeNode) : options.includeStyleProperties;
		const sourceStyle = cloneCSSStyle(nativeNode, clonedNode, options, selected, isRoot);
		const viewport = isRoot ? rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.documentViewport : void 0;
		if (viewport) normalizeDocumentViewport(clonedNode, viewport);
		clonePseudoElements(nativeNode, clonedNode, selected, options);
		const scrollbarClass = await cloneScrollbarStyles(nativeNode, clonedNode, options, selected, viewport !== void 0);
		if (viewport === null || viewport === void 0 ? void 0 : viewport.trailingScrollbar) viewport.trailingScrollbar.scrollbarClass = scrollbarClass;
		cloneInputValue(nativeNode, clonedNode);
		cloneOptionSelection(nativeNode, clonedNode);
		cloneClipPathReferences(nativeNode, clonedNode);
		if (isInstanceOfElement(nativeNode, HTMLIFrameElement) && readDOMProperty(clonedNode, "tagName") === "DIV") {
			let scrollLeft = 0;
			let scrollTop = 0;
			try {
				scrollLeft = readDOMProperty(readDOMProperty(nativeNode, "contentWindow"), "scrollX");
				scrollTop = readDOMProperty(readDOMProperty(nativeNode, "contentWindow"), "scrollY");
			} catch (_c) {}
			cloneScrollState(nativeNode, readDOMProperty(clonedNode, "firstElementChild"), options, scrollLeft, scrollTop);
			writeDOMProperty(readDOMProperty(clonedNode, "style"), "overflow", "hidden");
			if (!readDOMProperty(readDOMProperty(clonedNode, "style"), "transform") || readDOMProperty(readDOMProperty(clonedNode, "style"), "transform") === "none") writeDOMProperty(readDOMProperty(clonedNode, "style"), "transform", "translate(0px, 0px)");
		} else if (!(viewport === null || viewport === void 0 ? void 0 : viewport.trailingScrollbar)) cloneScrollState(nativeNode, clonedNode, options);
		if (sourceStyle) restoreScrollbarBox(nativeNode, clonedNode, sourceStyle, selected);
		freezeScrollbarPresence(nativeNode, clonedNode, sourceStyle);
		if (viewport === null || viewport === void 0 ? void 0 : viewport.anchorAbsoluteDescendants) readDOMMethod(readDOMProperty(clonedNode, "style"), "setProperty")("position", "relative", "important");
		if (rootLayout) {
			normalizeRootLayout(rootLayout, nativeNode, clonedNode, isRoot);
			if (isRoot && !viewport && sourceStyle && !options.includeStyleProperties && !options.stylePropertiesForNode) rootLayout.retainedInsets = normalizeRootInsets(nativeNode, clonedNode, sourceStyle, options, rootLayout.fixedHooks, rootLayout.fractionalFixed);
			if (!isRoot && sourceStyle && !selected) preserveNestedBlockSize(rootLayout.nestedBlockSize, nativeNode, clonedNode, sourceStyle);
			bindContentVisibility(rootLayout.visibility, nativeNode, clonedNode, selected);
		}
		const animationState = (_a = getTask(options)) === null || _a === void 0 ? void 0 : _a.cssAnimations;
		animationState === null || animationState === void 0 || animationState.rememberStylesheet(nativeNode, clonedNode);
		if (sourceStyle) animationState === null || animationState === void 0 || animationState.observe(nativeNode, clonedNode, sourceStyle, selected);
		animationState === null || animationState === void 0 || animationState.sealBaseline(clonedNode);
		if (viewport) applyStyle(clonedNode, {
			width: options.width == null ? viewport.width : void 0,
			height: options.height == null ? viewport.height : void 0
		});
		if (!isRoot && (rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.fixedHooks)) rememberFixedHookBaseline(rootLayout.fixedHooks, nativeNode, clonedNode);
		(_b = options.onCloneNode) === null || _b === void 0 || _b.call(options, nativeNode, clonedNode);
	}
	return clonedNode;
}
async function ensureSVGSymbols(source, clone, options) {
	await embedSVGReferences(source, clone, options, (definition) => cloneNode(definition, options, true, false, readDOMProperty(clone, "ownerDocument")));
	return clone;
}
async function cloneNode(node, options, isRoot, resolveSymbols = true, targetDocument, rootLayout) {
	var _a;
	const task = getTask(options);
	task === null || task === void 0 || task.check();
	const yieldToBrowser = task === null || task === void 0 ? void 0 : task.maybeYieldClone();
	if (yieldToBrowser) await yieldToBrowser;
	task === null || task === void 0 || task.check();
	if (readDOMProperty(node, "nodeType") === Node.COMMENT_NODE) return null;
	if (!isRoot && readDOMProperty(node, "nodeType") === 1 && ((_a = options.exclude) === null || _a === void 0 ? void 0 : _a.some((selector) => readDOMMethod(node, "matches")(selector)))) {
		task === null || task === void 0 || task.excludeSource(node);
		return null;
	}
	if (!isRoot && options.filter && !options.filter(node)) {
		task === null || task === void 0 || task.excludeSource(node);
		return null;
	}
	const copyDocument = targetDocument || createCloneDocument(readDOMProperty(node, "ownerDocument"));
	const releaseScrollbarStyles = isRoot ? beginScrollbarStyleScope(options) : void 0;
	const result = Promise.resolve(node).then((clonedNode) => cloneSingleNode(clonedNode, options, copyDocument, resolveSymbols, isRoot)).then((clonedNode) => {
		if (isInstanceOfElement(node, Element)) task === null || task === void 0 || task.registerClone(clonedNode, node);
		return cloneChildren(node, clonedNode, options, copyDocument, resolveSymbols, rootLayout);
	}).then((clonedNode) => decorate(node, clonedNode, options, isRoot, rootLayout)).then((clonedNode) => isRoot && resolveSymbols ? ensureSVGSymbols(node, clonedNode, options) : clonedNode);
	if (!releaseScrollbarStyles) return result;
	return result.then((clone) => {
		releaseScrollbarStyles();
		return clone;
	}, (error) => {
		releaseScrollbarStyles();
		throw error;
	});
}
// node_modules/html-to-image/es/inset-shadow-snapshot.js
var htmlNS$2 = "http://www.w3.org/1999/xhtml";
var integerPixels = /^-?\d+px$/;
var zero$1 = (value) => /^(?:0(?:px|%)?\s*)*$/.test(value);
var initial$1 = (value, expected) => !value || value === expected;
var responsive = /(?:var|env|attr|calc|min|max|clamp|anchor|anchor-size)\s*\(|(?:\d|\.)(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|r?em|ex|ch|r?lh)\b|\\/i;
var geometry = [
	"width",
	"height",
	"left",
	"right",
	"top",
	"bottom",
	...[
		"left",
		"right",
		"top",
		"bottom"
	].map((side) => `margin-${side}`),
	...[
		"left",
		"right",
		"top",
		"bottom"
	].map((side) => `padding-${side}`),
	"inline-size",
	"block-size",
	...[
		"inline-start",
		"inline-end",
		"block-start",
		"block-end"
	].map((side) => `inset-${side}`),
	...[
		"inline-start",
		"inline-end",
		"block-start",
		"block-end"
	].map((side) => `margin-${side}`),
	...[
		"inline-start",
		"inline-end",
		"block-start",
		"block-end"
	].map((side) => `padding-${side}`),
	...[
		"left",
		"right",
		"top",
		"bottom"
	].map((side) => `border-${side}-width`)
];
var tags = /* @__PURE__ */ new Set([
	"div",
	"span",
	"p",
	"section",
	"article",
	"main",
	"aside",
	"header",
	"footer"
]);
var ghostProperties = /* @__PURE__ */ new Set([
	"content",
	"display",
	"float",
	"position",
	"left",
	"top",
	"width",
	"height",
	"margin",
	"margin-top",
	"margin-right",
	"margin-bottom",
	"margin-left",
	"overflow",
	"overflow-x",
	"overflow-y",
	"scroll-snap-align",
	"scroll-margin-left",
	"scroll-margin-right",
	"scroll-margin-top",
	"scroll-margin-bottom"
]);
function opaqueColor$2(value) {
	if (/^(?:black|silver|gray|white|maroon|red|purple|fuchsia|green|lime|olive|yellow|navy|blue|teal|aqua|orange)$/.test(value)) return true;
	const match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*(1))?\s*\)$/.exec(value);
	return !!match && match.slice(1, 4).every((channel) => Number(channel) <= 255);
}
function shadows(value, width, height) {
	const items = value.match(/(?:rgba?\([^)]*\)|[^,])+/g);
	if (!items || items.length > 8) return void 0;
	const layers = [];
	for (let index = 0; index < items.length; index += 1) {
		const tokens = items[index].trim().match(/rgba?\([^)]*\)|[^\s]+/g) || [];
		if (tokens.filter((token) => token === "inset").length !== 1) return void 0;
		const colors = tokens.filter(opaqueColor$2);
		if (colors.length !== 1) return void 0;
		const lengths = tokens.filter((token) => token !== "inset" && token !== colors[0]);
		if (lengths.length < 2 || lengths.length > 4 || lengths.some((token) => token !== "0" && !integerPixels.test(token))) return void 0;
		const numbers = lengths.map(parseFloat);
		if (numbers.slice(2).some((number) => number !== 0)) return void 0;
		const [x, y] = numbers, bands = [];
		if (x) {
			const size = Math.min(Math.abs(x), width);
			bands.push({
				left: x > 0 ? 0 : width - size,
				top: 0,
				width: size,
				height,
				color: colors[0]
			});
		}
		if (y) {
			const size = Math.min(Math.abs(y), height);
			bands.push({
				left: 0,
				top: y > 0 ? 0 : height - size,
				width,
				height: size,
				color: colors[0]
			});
		}
		layers.push(bands);
	}
	return layers.reverse().reduce((bands, layer) => bands.concat(layer), []);
}
function safeInsetShadowRules(rules, root) {
	return Array.from(rules).every((rule) => {
		var _a;
		if (rule.type === CSSRule.STYLE_RULE) {
			const item = rule;
			if (((_a = item.cssRules) === null || _a === void 0 ? void 0 : _a.length) || !/^\.u[a-z0-9]+::(?:before|after)$/.test(item.selectorText)) return false;
			const origin = item.selectorText.replace(/::(?:before|after)$/, "");
			if (root.querySelectorAll(origin).length !== 1) return false;
			const style = item.style, value = (name) => style.getPropertyValue(name);
			return ["\"\"", "''"].includes(value("content")) && [
				"",
				"initial",
				"static"
			].includes(value("position")) && value("display") === "block" && value("float") === "left" && value("width") === "100%" && value("height") === "1px" && value("margin-top") === "0px" && value("margin-left") === "0px" && value("margin-right") === "-100%" && value("margin-bottom") === "-1px" && value("overflow-x") === "hidden" && value("overflow-y") === "hidden" && ["start", "start start"].includes(value("scroll-snap-align")) && [
				"left",
				"right",
				"top",
				"bottom"
			].every((side) => integerPixels.test(value("scroll-margin-" + side))) && Array.from(style).every((name) => value(name) === "initial" && style.getPropertyPriority(name) === "important" || ghostProperties.has(name) && style.getPropertyPriority(name) === "important" && !responsive.test(value(name)) && !/[a-z-]+\s*\(/i.test(value(name)));
		}
		const group = rule;
		return /^@layer(?:\s+[\w.-]+)?\s*\{/.test(rule.cssText) && !!group.cssRules && safeInsetShadowRules(group.cssRules, root);
	});
}
function safeBox(node) {
	const style = node.style, value = (name) => style.getPropertyValue(name);
	if (Array.from(style).includes("all") || /(?:^|;)\s*all\s*:/i.test(node.getAttribute("style") || "") || !tags.has(node.localName) || node.namespaceURI !== htmlNS$2 || Array.from(node.attributes).some((attr) => attr.namespaceURI !== "http://www.w3.org/2000/xmlns/" && (attr.namespaceURI || ![
		"id",
		"class",
		"style"
	].includes(attr.name))) || !["block", "inline-block"].includes(value("display")) || value("display") === "inline-block" && value("vertical-align") !== "top" || ![
		"static",
		"relative",
		"absolute"
	].includes(value("position")) || !initial$1(value("opacity"), "1") || !initial$1(value("visibility"), "visible") || !initial$1(value("zoom"), "1") || !initial$1(value("writing-mode"), "horizontal-tb") || !initial$1(value("direction"), "ltr") || !initial$1(value("float"), "none") || !initial$1(value("clear"), "none") || !initial$1(value("column-count"), "auto") || !initial$1(value("column-width"), "auto") || !initial$1(value("contain"), "none") || !initial$1(value("container-type"), "normal") || !initial$1(value("content-visibility"), "visible") || !initial$1(value("isolation"), "auto") || !initial$1(value("mix-blend-mode"), "normal") || !initial$1(value("clip"), "auto") || !initial$1(value("transform-style"), "flat") || !initial$1(value("will-change"), "auto") || !initial$1(value("animation-name"), "none") || !["", "0s"].includes(value("transition-duration")) || !["", "0s"].includes(value("transition-delay")) || ![
		"",
		"normal",
		"none"
	].includes(value("content")) || ![
		"",
		"normal",
		"auto"
	].includes(value("position-anchor")) || !initial$1(value("anchor-name"), "none") || !initial$1(value("position-area"), "none") || !initial$1(value("position-try"), "none") || !["", "auto"].includes(value("z-index")) && !/^\d+$/.test(value("z-index")) || [
		"transform",
		"translate",
		"scale",
		"rotate",
		"perspective",
		"offset-path",
		"filter",
		"backdrop-filter",
		"clip-path",
		"background-image",
		"border-image-source",
		"mask-image",
		"mask-border-source",
		"-webkit-mask-box-image-source",
		"-webkit-box-reflect",
		"text-shadow"
	].some((name) => !initial$1(value(name), "none")) || ["mask-border", "-webkit-mask-box-image"].some((name) => value(name) && !/^none(?:\s|$)/.test(value(name))) || Array.from(style).some((name) => name.startsWith("--") || responsive.test(value(name)) || (value(name).match(/[a-z-]+\s*\(/gi) || []).some((match) => !/^rgba?\s*\($/i.test(match)))) return false;
	return geometry.every((name) => !value(name) || value(name) === "auto" || integerPixels.test(value(name)));
}
function ownerBands(node) {
	const style = node.style, value = (name) => style.getPropertyValue(name);
	if (!["relative", "absolute"].includes(value("position")) || !["overflow-x", "overflow-y"].every((name) => initial$1(value(name), "visible")) || !integerPixels.test(value("width")) || !integerPixels.test(value("height")) || !["content-box", "border-box"].includes(value("box-sizing") || "content-box") || ![
		"left",
		"right",
		"top",
		"bottom"
	].every((side) => zero$1(value("padding-" + side)) && zero$1(value("border-" + side + "-width"))) || ![
		"inline-start",
		"inline-end",
		"block-start",
		"block-end"
	].every((side) => zero$1(value("padding-" + side)) && zero$1(value("border-" + side + "-width"))) || ![
		"min-width",
		"min-height",
		"min-inline-size",
		"min-block-size"
	].every((name) => zero$1(value(name))) || ![
		"max-width",
		"max-height",
		"max-inline-size",
		"max-block-size"
	].every((name) => initial$1(value(name), "none")) || !initial$1(value("aspect-ratio"), "auto") || Array.from(style).some((name) => name.includes("radius") && !zero$1(value(name))) || !initial$1(value("scroll-snap-type"), "none") || Array.from(node.childNodes).some((child) => child.nodeType !== Node.ELEMENT_NODE && child.nodeType !== Node.COMMENT_NODE && child.textContent) || Array.from(node.children).some((child) => !["relative", "absolute"].includes(child.style.position))) return void 0;
	const width = parseFloat(value("width")), height = parseFloat(value("height"));
	if (width <= 0 || height <= 0 || width > 4096 || height > 4096) return void 0;
	if (!initial$1(value("inline-size"), `${width}px`) || !initial$1(value("block-size"), `${height}px`)) return void 0;
	return shadows(value("box-shadow"), width, height);
}
/** Synchronous core for a validated, privately parsed final SVG snapshot. */
function normalizeInsetShadows(svg, root, rulesSafe) {
	const parsed = svg.ownerDocument;
	if (!rulesSafe || parsed.defaultView !== null || parsed.contentType !== "image/svg+xml" || root.ownerDocument !== parsed || !svg.contains(root)) return false;
	const nodes = [root, ...Array.from(root.querySelectorAll("*"))];
	if (nodes.length > 128) return false;
	const owners = nodes.filter((node) => node.style.boxShadow && node.style.boxShadow !== "none");
	if (!owners.length || owners.length > 16) return false;
	if (!nodes.every(safeBox)) return false;
	const plans = owners.map((node) => ({
		node,
		bands: ownerBands(node)
	}));
	if (plans.some((plan) => !plan.bands) || !plans.some((plan) => plan.bands.length)) return false;
	const prepared = plans.map(({ node, bands }) => {
		const fragment = parsed.createDocumentFragment();
		const children = [];
		bands.forEach((band) => {
			const child = parsed.createElementNS(htmlNS$2, "div");
			const declarations = {
				all: "initial",
				display: "block",
				position: "absolute",
				left: `${band.left}px`,
				top: `${band.top}px`,
				width: `${band.width}px`,
				height: `${band.height}px`,
				margin: "0",
				border: "0",
				padding: "0",
				"border-radius": "0",
				"box-sizing": "border-box",
				"background-color": band.color,
				"pointer-events": "none",
				"scroll-snap-align": "none",
				"z-index": "auto"
			};
			Object.keys(declarations).forEach((name) => child.style.setProperty(name, declarations[name], "important"));
			fragment.append(child);
			children.push(child);
		});
		const originalStyle = node.getAttribute("style");
		const surrogate = parsed.createElementNS(htmlNS$2, "div");
		if (originalStyle != null) surrogate.setAttribute("style", originalStyle);
		surrogate.style.setProperty("box-shadow", "none", "important");
		return {
			node,
			fragment,
			children,
			originalStyle,
			style: surrogate.getAttribute("style")
		};
	});
	try {
		prepared.forEach(({ node, fragment, style }) => {
			node.setAttribute("style", style);
			node.insertBefore(fragment, node.firstChild);
		});
		return true;
	} catch (_a) {
		prepared.forEach(({ node, children, originalStyle }) => {
			children.forEach((child) => {
				if (child.parentNode === node) child.remove();
			});
			if (originalStyle == null) node.removeAttribute("style");
			else node.setAttribute("style", originalStyle);
		});
		return false;
	}
}
// node_modules/html-to-image/es/firefox-video-raster.js
var htmlNS$1 = "http://www.w3.org/1999/xhtml";
var pixelBudget = 1048576;
var appUnitsPerPixel = 60;
var pixels$1 = /^-?\d+(?:\.\d+)?px$/;
var percentages = /^(\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/;
function pausedFrame(video) {
	return readDOMProperty(video, "paused") && !readDOMProperty(video, "seeking") && !readDOMProperty(video, "controls") && !readDOMProperty(video, "poster") && !readDOMProperty(video, "srcObject") && readDOMProperty(video, "textTracks").length === 0 && !!readDOMProperty(video, "currentSrc") && readDOMProperty(video, "readyState") >= readDOMProperty(video, "HAVE_CURRENT_DATA");
}
function matchesBox(image, box) {
	return [
		"width",
		"height",
		"left",
		"top"
	].every((name) => {
		const value = image.style[name];
		return pixels$1.test(value) && parseFloat(value) === box[name];
	});
}
function observeFirefoxVideo(root, task, width, height, pixelRatio) {
	if (![
		1,
		2,
		3
	].includes(pixelRatio) || ![width, height].every((size) => Number.isInteger(size) && size > 0) || width * pixelRatio > 2048 || height * pixelRatio > 2048 || width * height * pixelRatio * pixelRatio > pixelBudget || task.options.onCloneNode || !/\bGecko\/20100101 Firefox\/157\.0\b/.test(navigator.userAgent) || !navigator.platform.startsWith("Mac") || document.visibilityState !== "visible" || typeof ResizeObserver === "undefined") return void 0;
	const signal = task.context.signal;
	let observer;
	let gridConfirmed = false;
	const stop = () => {
		observer === null || observer === void 0 || observer.disconnect();
		observer = void 0;
		gridConfirmed = false;
		signal.removeEventListener("abort", stop);
		document.removeEventListener("visibilitychange", stop);
	};
	try {
		if (readDOMProperty(root, "ownerDocument") !== document || readDOMProperty(root, "localName") !== "div" || readDOMProperty(root, "childElementCount") !== 1) return void 0;
		const video = readDOMProperty(root, "firstElementChild");
		if (readDOMProperty(video, "namespaceURI") !== htmlNS$1 || readDOMProperty(video, "localName") !== "video" || !pausedFrame(video) || readDOMProperty(video, "offsetParent") !== root) return void 0;
		const viewport = readDOMMethod(root, "getBoundingClientRect")();
		if (viewport.width !== width || viewport.height !== height || ![viewport.left, viewport.top].every((value) => Number.isInteger(value * pixelRatio))) return void 0;
		const rect = readDOMMethod(video, "getBoundingClientRect")();
		if (!rect.width || !rect.height) return void 0;
		const box = {
			width: rect.width,
			height: rect.height,
			left: rect.left - viewport.left,
			top: rect.top - viewport.top
		};
		const mediaSource = readDOMProperty(video, "currentSrc");
		const mediaTime = readDOMProperty(video, "currentTime");
		const copies = /* @__PURE__ */ new WeakMap();
		observer = new ResizeObserver(([entry]) => {
			var _a, _b;
			if (!observer) return;
			const css = (_a = entry === null || entry === void 0 ? void 0 : entry.contentBoxSize) === null || _a === void 0 ? void 0 : _a[0];
			const device = (_b = entry === null || entry === void 0 ? void 0 : entry.devicePixelContentBoxSize) === null || _b === void 0 ? void 0 : _b[0];
			gridConfirmed = !!css && !!device && css.inlineSize === width && css.blockSize === height && device.inlineSize === width * pixelRatio && device.blockSize === height * pixelRatio;
		});
		observer.observe(root, { box: "device-pixel-content-box" });
		signal.addEventListener("abort", stop, { once: true });
		document.addEventListener("visibilitychange", stop, { once: true });
		return {
			rememberClone(copy) {
				const image = readDOMProperty(copy, "firstElementChild");
				if (!observer || !image || image.localName !== "img" || task.getCloneSource(image) !== video || readDOMProperty(video, "currentSrc") !== mediaSource || readDOMProperty(video, "currentTime") !== mediaTime || !pausedFrame(video) || !matchesBox(image, box)) return;
				const currentViewport = readDOMMethod(root, "getBoundingClientRect")();
				if (currentViewport.left !== viewport.left || currentViewport.top !== viewport.top) return;
				const source = image.getAttribute("src");
				const naturalWidth = readDOMProperty(image, "naturalWidth");
				const naturalHeight = readDOMProperty(image, "naturalHeight");
				if ((source === null || source === void 0 ? void 0 : source.startsWith("data:image/png;base64,")) && naturalWidth && naturalHeight && naturalWidth * naturalHeight <= pixelBudget) copies.set(image, {
					source,
					box,
					naturalWidth,
					naturalHeight
				});
			},
			finish(copy) {
				const confirmed = gridConfirmed && document.visibilityState === "visible";
				stop();
				const image = readDOMProperty(copy, "firstElementChild");
				return confirmed && image ? copies.get(image) : void 0;
			},
			stop
		};
	} catch (_a) {
		stop();
		return;
	}
}
function firefoxVideoDestination(root, frame) {
	const image = root.firstElementChild;
	if (root.childElementCount !== 1 || (image === null || image === void 0 ? void 0 : image.namespaceURI) !== htmlNS$1 || image.localName !== "img" || image.hasAttribute("hidden") || image.hasAttribute("popover") || image.getAttribute("srcset") || image.getAttribute("src") !== frame.source || !matchesBox(image, frame.box)) return void 0;
	const style = image.style;
	const fit = style.objectFit;
	const position = percentages.exec(style.objectPosition);
	if (!position || Number(position[1]) > 100 || Number(position[2]) > 100 || ![
		"cover",
		"contain",
		"fill",
		"none",
		"scale-down"
	].includes(fit) || !["", "none"].includes(style.getPropertyValue("object-view-box")) || !["", "auto"].includes(style.imageRendering) || !["", "none"].includes(style.outlineStyle) || !["", "none"].includes(style.backgroundImage)) return void 0;
	const width = Math.round(frame.box.width * appUnitsPerPixel);
	const height = Math.round(frame.box.height * appUnitsPerPixel);
	const naturalWidth = frame.naturalWidth * appUnitsPerPixel;
	const naturalHeight = frame.naturalHeight * appUnitsPerPixel;
	let paintedWidth = width;
	let paintedHeight = height;
	if (fit === "none") {
		paintedWidth = naturalWidth;
		paintedHeight = naturalHeight;
	} else if (fit !== "fill") {
		const cover = fit === "cover";
		const ratio = Math.fround(naturalWidth / naturalHeight);
		const widthAtFullHeight = Math.fround(height * ratio);
		if (width < widthAtFullHeight === cover) paintedWidth = Math.round(widthAtFullHeight);
		else paintedHeight = Math.round(Math.fround(width * Math.fround(1 / ratio)));
		if (!cover) {
			if (width - paintedWidth < appUnitsPerPixel) paintedWidth = width;
			if (height - paintedHeight < appUnitsPerPixel) paintedHeight = height;
		}
		if (fit === "scale-down") {
			paintedWidth = Math.min(paintedWidth, naturalWidth);
			paintedHeight = Math.min(paintedHeight, naturalHeight);
		}
	}
	const offset = (space, percentage) => Math.round(Math.fround(space * Math.fround(Number(percentage) / 100))) / appUnitsPerPixel;
	return {
		image,
		width: paintedWidth / appUnitsPerPixel,
		height: paintedHeight / appUnitsPerPixel,
		left: offset(width - paintedWidth, position[1]),
		top: offset(height - paintedHeight, position[2])
	};
}
// node_modules/html-to-image/es/opaque-snapshot.js
var htmlNS = "http://www.w3.org/1999/xhtml";
var svgNS = "http://www.w3.org/2000/svg";
var zero = (value) => !value || /^(?:0(?:px|%)?\s*)+$/.test(value);
var initial = (value, expected) => !value || value === expected;
var onlyAttributes = (element, names) => Array.from(element.attributes).every((attribute) => attribute.namespaceURI === "http://www.w3.org/2000/xmlns/" || !attribute.namespaceURI && names.includes(attribute.name));
function opaqueColor$1(value) {
	return /^(?:black|silver|gray|white|maroon|red|purple|fuchsia|green|lime|olive|yellow|navy|blue|teal|aqua|orange)$/.test(value) || /^rgb\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*\)$/.test(value) || /^rgba\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*1\s*\)$/.test(value);
}
function mayHaveOpaqueBackground(root) {
	try {
		return root.namespaceURI === htmlNS && root.localName === "div" && opaqueColor$1(root.style.backgroundColor);
	} catch (_a) {
		return true;
	}
}
function coversViewport(root, width, height, onlyFixedImage = false) {
	var _a;
	const style = root.style;
	const value = (name) => style.getPropertyValue(name);
	if (value("width") !== `${width}px` || value("height") !== `${height}px` || !["block", "flow-root"].includes(value("display")) || !initial(value("visibility"), "visible") || !initial(value("opacity"), "1") || !initial(value("direction"), "ltr") || ![
		"",
		"auto",
		"none"
	].includes(value("appearance")) || !initial(value("writing-mode"), "horizontal-tb") || !initial(value("zoom"), "1") || !initial(value("float"), "none") || !initial(value("content"), "normal") || ![
		"",
		"auto",
		"normal"
	].includes(value("position-anchor")) || !initial(value("position-area"), "none") || !initial(value("position-try"), "none") || !initial(value("position-visibility"), "anchors-visible") || !initial(value("background-clip"), "border-box") || !initial(value("-webkit-background-clip"), "border-box") || !initial(value("background-image"), "none") || !initial(value("animation-name"), "none")) return false;
	const position = value("position");
	if (![
		"static",
		"relative",
		"absolute"
	].includes(position)) return false;
	if (!(root.localName === "img" || onlyFixedImage || position === "absolute" || value("display") === "flow-root" || ["overflow-x", "overflow-y"].every((name) => [
		"hidden",
		"scroll",
		"auto"
	].includes(value(name))) || /(?:^|\s)(?:layout|paint|content|strict)(?:\s|$)/.test(value("contain")))) return false;
	if (position !== "static" && ![["left", "inset-inline-start"], ["top", "inset-block-start"]].every((names) => names.every((name) => zero(value(name))) && names.some((name) => value(name)))) {
		if (position !== "absolute" || root.localName !== "div" || ((_a = root.parentElement) === null || _a === void 0 ? void 0 : _a.childNodes.length) !== 1 || value("all") || !initial(value("align-self"), "auto") || !initial(value("justify-self"), "auto") || [
			"left",
			"right",
			"top",
			"bottom",
			"inset-inline-start",
			"inset-inline-end",
			"inset-block-start",
			"inset-block-end"
		].some((name) => value(name))) return false;
	}
	if ([
		"transform",
		"translate",
		"rotate",
		"scale",
		"filter",
		"backdrop-filter",
		"clip-path",
		"mask-image",
		"mask-border-source",
		"-webkit-mask-box-image-source",
		"offset-path",
		"-webkit-box-reflect"
	].some((name) => !initial(value(name), "none"))) return false;
	if (["mask-border", "-webkit-mask-box-image"].some((name) => {
		const mask = value(name);
		return mask && !/^none(?:\s|$)/.test(mask);
	})) return false;
	if (!initial(value("clip"), "auto")) return false;
	if (!initial(value("mix-blend-mode"), "normal")) return false;
	if ([
		"margin-top",
		"margin-right",
		"margin-bottom",
		"margin-left",
		"margin-block-start",
		"margin-block-end",
		"margin-inline-start",
		"margin-inline-end",
		"border-top-width",
		"border-right-width",
		"border-bottom-width",
		"border-left-width"
	].some((name) => !zero(value(name)))) return false;
	if (Array.from(style).some((name) => name.includes("radius") && !zero(value(name)))) return false;
	if ([
		["inline-size", `${width}px`],
		["block-size", `${height}px`],
		["max-width", "none"],
		["max-height", "none"],
		["max-inline-size", "none"],
		["max-block-size", "none"]
	].some(([name, expected]) => !initial(value(name), expected))) return false;
	return [
		"min-width",
		"min-height",
		"min-inline-size",
		"min-block-size"
	].every((name) => zero(value(name)));
}
function leavesCoverageUnchanged(rules, protectedElements) {
	return Array.from(rules).every((rule) => {
		var _a;
		if (rule.type === CSSRule.FONT_FACE_RULE) return true;
		if (rule.type === CSSRule.STYLE_RULE) {
			const styleRule = rule;
			if ((_a = styleRule.cssRules) === null || _a === void 0 ? void 0 : _a.length) return false;
			const selector = styleRule.selectorText;
			if (/[&]|:(?!:?(?:before|after)\b)/.test(selector)) return false;
			const origin = selector.replace(/::(?:before|after)\b/g, "");
			return protectedElements.every((element) => !element.matches(origin));
		}
		const group = rule;
		return !!group.cssRules && leavesCoverageUnchanged(group.cssRules, protectedElements);
	});
}
function parseSnapshot(source) {
	try {
		const xml = decodeURIComponent(source.slice(source.indexOf(",") + 1));
		return new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
	} catch (_a) {
		return;
	}
}
function hasLinearGradientBackground(svg, allowNonRepeating) {
	const gradient = allowNonRepeating ? /^(?:repeating-)?linear-gradient\(/i : /^repeating-linear-gradient\(/i;
	try {
		const candidates = svg.querySelectorAll("[style*=\"linear-gradient(\" i]");
		return Array.from(candidates).some((candidate) => {
			var _a;
			const value = (_a = candidate.style) === null || _a === void 0 ? void 0 : _a.backgroundImage;
			return !!value && splitCssList(value).some((layer) => gradient.test(layer));
		});
	} catch (_a) {
		return false;
	}
}
function integralViewport(width, height) {
	return width > 0 && height > 0 && Number.isInteger(width) && Number.isInteger(height);
}
var hasDefaultViewport = (svg, width, height) => svg.namespaceURI === svgNS && svg.localName === "svg" && svg.getAttribute("width") === `${width}` && svg.getAttribute("height") === `${height}` && svg.getAttribute("viewBox") === `0 0 ${width} ${height}` && onlyAttributes(svg, [
	"width",
	"height",
	"viewBox"
]);
function viewportContents(svg, width, height) {
	if (!hasDefaultViewport(svg, width, height)) return;
	const children = Array.from(svg.children);
	const foreign = children.find((node) => node.localName === "foreignObject");
	const root = foreign === null || foreign === void 0 ? void 0 : foreign.firstElementChild;
	if (children.some((child) => child !== foreign && (child.namespaceURI !== svgNS || child.localName !== "style")) || !foreign || foreign.namespaceURI !== svgNS || foreign.getAttribute("width") !== "100%" || foreign.getAttribute("height") !== "100%" || foreign.getAttribute("x") !== "0" || foreign.getAttribute("y") !== "0" || !onlyAttributes(foreign, [
		"width",
		"height",
		"x",
		"y",
		"externalResourcesRequired"
	]) || foreign.children.length !== 1 || !root || root.namespaceURI !== htmlNS || root.hasAttribute("hidden") || root.hasAttribute("popover") || root.hasAttribute("dir") && root.getAttribute("dir") !== "ltr") return;
	return {
		foreign,
		root
	};
}
function reframeUpsampledContain(svg, contents, image, raster, width, height) {
	const { upsampledContain } = raster;
	const { foreign, root } = contents;
	if (!upsampledContain || !coversViewport(root, width, height, true) || Array.from(root.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && child.textContent) || ![root, image].every(({ style }) => opaqueColor$1(style.backgroundColor) && initial(style.backgroundImage, "none") && initial(style.backgroundClip, "border-box") && initial(style.getPropertyValue("-webkit-background-clip"), "border-box") && initial(style.outlineStyle, "none"))) return false;
	const [clipLeft, clipTop, clipRight, clipBottom] = upsampledContain.clip;
	const [left, top, right, bottom] = upsampledContain.frame;
	const boxLeft = Math.round(clipLeft);
	const boxTop = Math.round(clipTop);
	const clip = root.ownerDocument.createElementNS(htmlNS, "div");
	clip.style.cssText = `display:block;position:absolute;left:${boxLeft}px;top:${boxTop}px;width:${Math.round(clipRight) - boxLeft}px;height:${Math.round(clipBottom) - boxTop}px;overflow:hidden`;
	clip.style.backgroundColor = image.style.backgroundColor;
	image.style.cssText = `display:block;position:absolute;left:${left - boxLeft}px;top:${top - boxTop}px;width:${right - left}px;height:${bottom - top}px;object-fit:fill`;
	image.style.clipPath = `inset(${clipTop - top}px ${right - clipRight}px ${bottom - clipBottom}px ${clipLeft - left}px)`;
	if (!image.style.clipPath) return false;
	image.setAttribute("src", raster.bitmap.replace(/;base64,/i, ";hti-device-grid=1;base64,"));
	image.replaceWith(clip);
	clip.append(image);
	const deviceWidth = String(width * 3);
	const deviceHeight = String(height * 3);
	svg.setAttribute("width", deviceWidth);
	svg.setAttribute("height", deviceHeight);
	svg.setAttribute("viewBox", `0 0 ${deviceWidth} ${deviceHeight}`);
	svg.setAttribute("preserveAspectRatio", "none");
	foreign.setAttribute("width", deviceWidth);
	foreign.setAttribute("height", deviceHeight);
	root.style.width = `${deviceWidth}px`;
	root.style.height = `${deviceHeight}px`;
	root.style.inlineSize = `${deviceWidth}px`;
	root.style.blockSize = `${deviceHeight}px`;
	return true;
}
function patternShapeViewport(svg, width, height) {
	const contents = viewportContents(svg, width, height);
	const root = contents === null || contents === void 0 ? void 0 : contents.root;
	if (!root || root.localName !== "div" || svg.children.length !== 1) return void 0;
	const shapes = [
		"rect",
		"circle",
		"ellipse",
		"path",
		"polygon",
		"polyline",
		"svg",
		"use",
		"g",
		"defs",
		"pattern",
		"symbol"
	];
	const elements = Array.from(root.querySelectorAll("*"));
	if (elements.length > 128 || elements.some((element) => element.namespaceURI !== svgNS || !shapes.includes(element.localName)) || Array.from(root.childNodes).some((node) => {
		var _a;
		return node.nodeType === Node.TEXT_NODE && ((_a = node.textContent) === null || _a === void 0 ? void 0 : _a.trim());
	})) return void 0;
	const effects = [
		["opacity", "1"],
		["fill-opacity", "1"],
		["stroke", "none"],
		["filter", "none"],
		["clip", "auto"],
		["clip-path", "none"],
		["mask-image", "none"],
		["background-image", "none"],
		["box-shadow", "none"],
		["mix-blend-mode", "normal"],
		["animation-name", "none"],
		["transform", "none"]
	];
	return [root, ...elements].every((element) => {
		const { style } = element;
		if (effects.some(([property, expected]) => !initial(style.getPropertyValue(property), expected) || property !== "transform" && !initial(element.getAttribute(property) || "", expected))) return false;
		if (element === root) return initial(style.backgroundColor, "rgba(0, 0, 0, 0)") || opaqueColor$1(style.backgroundColor);
		const name = element.localName;
		const transform = element.getAttribute("transform");
		if (transform && !/^translate\(-?\d+(?:[ ,]+-?\d+)?\)$/.test(transform)) return false;
		if (name !== "pattern") return true;
		const tile = element.firstElementChild;
		const fill = (tile === null || tile === void 0 ? void 0 : tile.style.fill) || (tile === null || tile === void 0 ? void 0 : tile.getAttribute("fill"));
		return element.childElementCount === 1 && element.getAttribute("patternUnits") === "userSpaceOnUse" && !element.hasAttribute("patternTransform") && onlyAttributes(element, [
			"id",
			"width",
			"height",
			"patternUnits"
		]) && (tile === null || tile === void 0 ? void 0 : tile.localName) === "rect" && zero(tile.getAttribute("x") || "") && zero(tile.getAttribute("y") || "") && !tile.hasAttribute("rx") && !tile.hasAttribute("ry") && tile.getAttribute("width") === element.getAttribute("width") && tile.getAttribute("height") === element.getAttribute("height") && !!fill && opaqueColor$1(fill);
	}) ? contents : void 0;
}
function canReadbackIsolatedPicture(svg, width, height, ratio, natural) {
	try {
		if (svg.children.length !== 1) return false;
		const contents = viewportContents(svg, width, height);
		const root = contents === null || contents === void 0 ? void 0 : contents.root;
		if (!root || root.localName !== "picture" || root.style.position !== "static" || !opaqueColor$1(root.style.backgroundColor) || !initial(root.style.whiteSpace, "normal") || !initial(root.style.boxShadow, "none") || !initial(root.style.outlineStyle, "none") || [
			"top",
			"right",
			"bottom",
			"left"
		].some((side) => !zero(root.style.getPropertyValue("padding-" + side))) || !coversViewport(root, width, height, true) || Array.from(root.childNodes).some((node) => node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.COMMENT_NODE && !(node.nodeType === Node.TEXT_NODE && /^[\t\n\f\r ]*$/.test(node.textContent || "")))) return false;
		const image = root.lastElementChild;
		const sources = Array.from(root.children).slice(0, -1);
		if (!image || image.localName !== "img" || image.namespaceURI !== htmlNS || !coversViewport(image, width, height) || sources.some((source) => source.localName !== "source" || source.namespaceURI !== htmlNS || source.childNodes.length || ![
			"",
			"none",
			"inline"
		].includes(source.style.display) || !initial(source.style.boxShadow, "none") || !initial(source.style.outlineStyle, "none") || !initial(source.style.filter, "none"))) return false;
		const active = sources.filter((source) => source.getAttribute("srcset"));
		return active.length === 1 && !active[0].hasAttribute("media") && canReadbackPictureBitmap(image, active[0].getAttribute("srcset"), width, height, ratio, natural);
	} catch (_a) {
		return false;
	}
}
/** Prove coverage from the final serialized snapshot; never from the source. */
function inspectOpaqueSnapshot(svg, width, height, visit, checkDensity = false, checkTransparent = false, videoRaster) {
	if (!svg) return false;
	let parserStyle;
	try {
		const contents = viewportContents(svg, width, height);
		if (!contents || contents.root.localName !== "div") return false;
		const { root, foreign } = contents;
		const color = root.style.backgroundColor;
		const opaqueBackground = opaqueColor$1(color);
		const transparent = checkTransparent && ["transparent", "rgba(0, 0, 0, 0)"].includes(color);
		if (!opaqueBackground && !transparent || !coversViewport(root, width, height)) return false;
		const videoFrame = videoRaster && matchVideoRaster(root, videoRaster);
		if (root.querySelector("canvas,video,audio,iframe,object,embed,link,script") || !videoFrame && root.querySelector("img") || Array.from(root.querySelectorAll("*")).some((node) => node.namespaceURI !== htmlNS)) return false;
		const styles = Array.from(svg.querySelectorAll("style"));
		if (videoFrame && styles.length) return false;
		const parserDocument = document.implementation.createHTMLDocument();
		parserStyle = parserDocument.createElement("style");
		parserDocument.head.append(parserStyle);
		let rulesSafe = true;
		let densityRulesSafe = true;
		const validStyles = styles.every((style) => {
			var _a;
			const text = style.textContent || "";
			if (/@import\b|@namespace\b|\\/i.test(text)) return false;
			parserStyle.textContent = text;
			const rules = (_a = parserStyle.sheet) === null || _a === void 0 ? void 0 : _a.cssRules;
			if (rules && visit) {
				try {
					rulesSafe = rulesSafe && safeInsetShadowRules(rules, root);
				} catch (_b) {
					rulesSafe = false;
				}
				if (checkDensity) try {
					densityRulesSafe = densityRulesSafe && safeDensityRules(rules, root);
				} catch (_c) {
					densityRulesSafe = false;
				}
			}
			return !!rules && leavesCoverageUnchanged(rules, [
				svg,
				foreign,
				root
			]);
		});
		if (validStyles) try {
			visit === null || visit === void 0 || visit(svg, root, rulesSafe, densityRulesSafe, transparent, videoFrame);
		} catch (_a) {}
		return validStyles && opaqueBackground && !videoFrame;
	} catch (_b) {
		return false;
	} finally {
		parserStyle === null || parserStyle === void 0 || parserStyle.remove();
	}
}
function foldFractionalFixed(svg, fractional, width, height) {
	const contents = viewportContents(svg, width, height);
	if (!contents || svg.querySelector("style, link")) return false;
	if (contents.root.localName !== "div") return false;
	const fixed = Array.from(contents.root.children).filter((node) => {
		var _a;
		return ((_a = node.style) === null || _a === void 0 ? void 0 : _a.position) === "fixed";
	});
	if (!fixed.length || fixed.length !== fractional.size) return false;
	const children = Array.from(contents.root.children);
	const changes = [];
	let changed = false;
	for (let index = 0; index < fixed.length; index += 1) {
		const node = fixed[index];
		const path = `${children.indexOf(node)}`;
		const transform = fractional.get(path);
		if (!transform) return false;
		const style = node.style;
		if (style.position !== "fixed") return false;
		const matrix = style.transform;
		if (matrix === "none") continue;
		const match = /^matrix\(1, 0, 0, 1, ([^,]+), ([^)]+)\)$/.exec(matrix);
		if (!match || Number(match[1]) !== transform.x || Number(match[2]) !== transform.y) return false;
		const left = parseFloat(style.left);
		const top = parseFloat(style.top);
		if (!Number.isFinite(left) || !Number.isFinite(top)) return false;
		changes.push({
			style,
			left: `${left + transform.x}px`,
			top: `${top + transform.y}px`
		});
		changed = true;
	}
	changes.forEach(({ style, left, top }) => {
		style.setProperty("left", left);
		style.setProperty("top", top);
		style.setProperty("transform", "matrix(1, 0, 0, 1, 0, 0)");
		style.setProperty("transform-origin", "0 0");
	});
	return changed;
}
function reframeFirefoxVideo(svg, frame, width, height) {
	const contents = viewportContents(svg, width, height);
	if (!contents || contents.root.localName !== "div" || svg.children.length !== 1) return false;
	const { root } = contents;
	const dest = firefoxVideoDestination(root, frame);
	if (!dest || !coversViewport(root, width, height) || !canReframeVideoSnapshot(root, dest.image)) return false;
	const owner = svg.ownerDocument;
	const clip = owner.createElementNS(htmlNS, "div");
	clip.setAttribute("style", dest.image.getAttribute("style") || "");
	clip.style.setProperty("overflow", "hidden");
	const image = owner.createElementNS(htmlNS, "img");
	image.setAttribute("src", frame.source);
	image.setAttribute("decoding", "sync");
	image.style.cssText = `position:absolute;display:block;left:${dest.left}px;top:${dest.top}px;width:${dest.width}px;height:${dest.height}px;object-fit:fill;object-position:50% 50%`;
	clip.append(image);
	root.replaceChild(clip, dest.image);
	return true;
}
/** Reuse the coverage parser; retain only the serialized private image. */
function prepareRasterSnapshot(source, width, height, pixelRatio, canvasWidth, canvasHeight, nativeRatio = 0, fillScaledViewport = false, videoViewport, videoRaster, firefoxVideoFrame, embeddedImagePhase, svgShapeReadback, opaqueBackgroundPossible = true, fractionalFixed) {
	let rasterSource = source;
	let denseSource;
	let denseImageSmoothingQuality;
	let denseCrop;
	let appliedVideoViewport;
	let normalizeRaster = false;
	let videoReadback = false;
	const serialize = (svg) => source.slice(0, source.indexOf(",") + 1) + encodeURIComponent(new XMLSerializer().serializeToString(svg));
	const sameDimensions = canvasWidth === width && canvasHeight === height;
	const eligible = source.length <= 1e6 && [
		1,
		2,
		3
	].includes(pixelRatio) && sameDimensions;
	const videoEligible = !!videoRaster && sameDimensions && source.length - videoRaster.source.length + encodeURIComponent(videoRaster.bitmap).length <= 1e6;
	const nativeWidth = width * nativeRatio;
	const nativeHeight = height * nativeRatio;
	const fitsNativeViewport = (w, h) => w <= 2048 && h <= 2048 && w * h <= 1048576;
	const boundedNativeViewport = fitsNativeViewport(nativeWidth, nativeHeight);
	const densityEligible = (eligible || videoEligible) && [2, 3].includes(nativeRatio) && (pixelRatio === 1 || pixelRatio === nativeRatio) && boundedNativeViewport;
	const coverageEligible = integralViewport(width, height);
	const safari = supportedSafari272();
	const macSafari = safari && navigator.platform.startsWith("Mac");
	const safariGradient = safari && /linear-gradient\(/i.test(source);
	const roundedCandidate = macSafari && eligible && boundedNativeViewport && [1, 2].includes(nativeRatio) && pixelRatio === nativeRatio && /border-(?:top|bottom)-(?:left|right)-radius/i.test(source);
	const touchCallout = safari && (safariGradient || densityEligible || roundedCandidate) && CSS.supports("-webkit-touch-callout", "none");
	const desktopSafariGradient = safariGradient && !touchCallout;
	const roundedReadback = roundedCandidate && !touchCallout;
	const transparentDensity = macSafari && !touchCallout && nativeRatio === 2 && pixelRatio === nativeRatio && densityEligible;
	const gradientCandidate = safariGradient && (desktopSafariGradient || /repeating-linear-gradient\(/i.test(source)) && !(pixelRatio === 3 && nativeRatio === 3 && touchCallout);
	const svg = coverageEligible && (opaqueBackgroundPossible || densityEligible || roundedReadback || videoRaster || firefoxVideoFrame || svgShapeReadback) || gradientCandidate || fillScaledViewport || videoViewport ? parseSnapshot(source) : void 0;
	const layerContents = svg && (embeddedImagePhase === null || embeddedImagePhase === void 0 ? void 0 : embeddedImagePhase.pictureLayer) && transparentDensity && svg.children.length === 1 && !svg.querySelector("style, link") ? viewportContents(svg, width, height) : void 0;
	const pictureLayer = layerContents && (embeddedImagePhase === null || embeddedImagePhase === void 0 ? void 0 : embeddedImagePhase.pictureLayer) && frozenPictureLayer(layerContents.root, width, height, nativeRatio, embeddedImagePhase.pictureLayer);
	const boundedPhase = (phase) => phase && fitsNativeViewport(nativeWidth + (phase.x ? 2 : 0), nativeHeight + (phase.y ? 2 : 0));
	const scaleViewport = (svg, foreign, root, phase) => {
		const rasterWidth = nativeWidth + ((phase === null || phase === void 0 ? void 0 : phase.x) ? 2 : 0);
		const rasterHeight = nativeHeight + ((phase === null || phase === void 0 ? void 0 : phase.y) ? 2 : 0);
		svg.setAttribute("width", String(rasterWidth));
		svg.setAttribute("height", String(rasterHeight));
		svg.setAttribute("viewBox", `0 0 ${rasterWidth} ${rasterHeight}`);
		svg.setAttribute("preserveAspectRatio", "none");
		foreign.setAttribute("width", String(rasterWidth));
		foreign.setAttribute("height", String(rasterHeight));
		if (phase) {
			root.style.setProperty("margin-left", `${phase.x / nativeRatio}px`);
			root.style.setProperty("margin-top", `${phase.y / nativeRatio}px`);
		}
		root.style.setProperty("zoom", String(nativeRatio));
		const serialized = serialize(svg);
		if (phase) denseCrop = {
			x: Math.round(phase.x),
			y: Math.round(phase.y)
		};
		return serialized;
	};
	const denseShape = svgShapeReadback && (svgShapeReadback.svgShapeViewport || svgShapeReadback.x !== 0 || svgShapeReadback.y !== 0);
	const shapeViewport = svg && svgShapeReadback && eligible && pixelRatio === nativeRatio && (!denseShape || nativeRatio === 2 && coverageEligible) && boundedPhase(svgShapeReadback) ? patternShapeViewport(svg, width, height) : void 0;
	let readFrequently = !!svg && (!!shapeViewport || gradientCandidate && hasLinearGradientBackground(svg, desktopSafariGradient) || !!(embeddedImagePhase === null || embeddedImagePhase === void 0 ? void 0 : embeddedImagePhase.alignedPicture) && macSafari && !touchCallout && densityEligible && pixelRatio === nativeRatio && canReadbackIsolatedPicture(svg, width, height, nativeRatio, embeddedImagePhase.alignedPicture));
	const opaque = inspectOpaqueSnapshot(coverageEligible ? svg : void 0, width, height, eligible || videoEligible ? (svg, root, rulesSafe, densityRulesSafe, transparent, videoFrame) => {
		if (!eligible && !videoFrame) return;
		if (transparent && roundedReadback && !readFrequently && !svg.querySelector("style") && hasRoundedSolidFills(root)) readFrequently = true;
		if (!videoFrame && !transparent && normalizeInsetShadows(svg, root, rulesSafe)) {
			normalizeRaster = true;
			return;
		}
		if (!densityEligible || transparent && !transparentDensity || !canScaleSnapshot(root, densityRulesSafe, transparent, videoFrame)) return;
		const phase = videoFrame && (videoRaster === null || videoRaster === void 0 ? void 0 : videoRaster.phase);
		if (phase && !boundedPhase(phase)) return;
		if (videoFrame && videoRaster) {
			videoFrame.setAttribute("src", videoRaster.bitmap);
			videoFrame.style.setProperty("object-fit", "fill");
			videoFrame.style.setProperty("object-position", "50% 50%");
		}
		denseSource = scaleViewport(svg, svg.querySelector("foreignObject"), root, phase);
	} : void 0, densityEligible, transparentDensity || roundedReadback, transparentDensity && videoEligible ? videoRaster : void 0);
	if (svg && shapeViewport && denseShape && svgShapeReadback) {
		denseSource = scaleViewport(svg, shapeViewport.foreign, shapeViewport.root, svgShapeReadback);
		denseCrop = {
			x: Math.floor(svgShapeReadback.x),
			y: Math.floor(svgShapeReadback.y)
		};
	}
	if (svg && coverageEligible && !denseSource && eligible && densityEligible && pixelRatio === nativeRatio && macSafari && !touchCallout && !fillScaledViewport && !videoViewport && svg.children.length === 1) {
		const contents = viewportContents(svg, width, height);
		const autoImage = (embeddedImagePhase === null || embeddedImagePhase === void 0 ? void 0 : embeddedImagePhase.alignedAutoImage) && nativeRatio === 2 ? contents === null || contents === void 0 ? void 0 : contents.root.firstElementChild : null;
		const automatic = contents && autoImage && coversViewport(contents.root, width, height, true) && denseAutoImage(contents.root, autoImage, nativeRatio, embeddedImagePhase === null || embeddedImagePhase === void 0 ? void 0 : embeddedImagePhase.autoObjectPosition);
		if (contents && autoImage && automatic) {
			autoImage.setAttribute("srcset", automatic.srcset.replace(/;base64,/i, ";hti-device-grid=1;base64,"));
			if (automatic.rasterPosition) autoImage.style.setProperty("object-position", automatic.rasterPosition);
			denseSource = scaleViewport(svg, contents.foreign, contents.root);
			if (automatic.downsample) denseImageSmoothingQuality = "high";
		} else if (contents && canScaleEmbeddedImage(contents.root) && opaqueColor$1(contents.root.style.backgroundColor) && coversViewport(contents.root, width, height)) {
			const bitmapSource = contents.root.getAttribute("src");
			contents.root.setAttribute("src", bitmapSource.replace(/;base64,/i, ";hti-device-grid=1;base64,"));
			denseSource = scaleViewport(svg, contents.foreign, contents.root, boundedPhase(embeddedImagePhase) ? embeddedImagePhase : void 0);
		}
	}
	if (svg && (fillScaledViewport || videoViewport) && hasDefaultViewport(svg, width, height)) {
		if (videoViewport) {
			svg.setAttribute("width", String(videoViewport.width));
			svg.setAttribute("height", String(videoViewport.height));
			svg.setAttribute("viewBox", `0 0 ${videoViewport.width} ${videoViewport.height}`);
			appliedVideoViewport = videoViewport;
		}
		if (fillScaledViewport) svg.setAttribute("preserveAspectRatio", "none");
		normalizeRaster = true;
	}
	if (svg && ((videoRaster === null || videoRaster === void 0 ? void 0 : videoRaster.nativeCrop) || (videoRaster === null || videoRaster === void 0 ? void 0 : videoRaster.intrinsicReadback)) && pixelRatio === nativeRatio && pixelRatio === (videoRaster.intrinsicReadback ? 3 : 1) && sameDimensions && !normalizeRaster && !fillScaledViewport && !videoViewport && !svg.querySelector("style, link")) {
		const contents = viewportContents(svg, width, height);
		const videoFrame = contents && matchVideoRaster(contents.root, videoRaster);
		if (contents && videoFrame && canReframeVideoSnapshot(contents.root, videoFrame, videoRaster.intrinsicReadback)) {
			if (videoRaster.upsampledContain) {
				normalizeRaster = reframeUpsampledContain(svg, contents, videoFrame, videoRaster, width, height);
				videoReadback = normalizeRaster;
			} else {
				videoFrame.setAttribute("src", videoRaster.bitmap);
				if (!videoRaster.intrinsicReadback) {
					videoFrame.style.setProperty("object-fit", "fill");
					videoFrame.style.setProperty("object-position", "50% 50%");
				}
				videoReadback = !!videoRaster.intrinsicReadback;
				normalizeRaster = true;
			}
		}
	}
	if (svg && firefoxVideoFrame && !normalizeRaster && !fillScaledViewport && !videoViewport && document.visibilityState === "visible" && window.devicePixelRatio === pixelRatio) try {
		normalizeRaster = reframeFirefoxVideo(svg, firefoxVideoFrame, width, height);
	} catch (_a) {}
	if (svg && (fractionalFixed === null || fractionalFixed === void 0 ? void 0 : fractionalFixed.size) && safari && !macSafari && nativeRatio === 3 && pixelRatio === 3 && sameDimensions && boundedNativeViewport) try {
		if (foldFractionalFixed(svg, fractionalFixed, width, height)) {
			normalizeRaster = true;
			readFrequently = false;
		}
	} catch (_b) {}
	if (svg && normalizeRaster) try {
		rasterSource = serialize(svg);
		if (videoReadback) readFrequently = true;
	} catch (_c) {
		appliedVideoViewport = void 0;
	}
	return Object.assign(Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({
		source: rasterSource,
		opaque
	}, appliedVideoViewport ? { videoViewport: appliedVideoViewport } : {}), readFrequently ? { readFrequently } : {}), denseSource ? { denseSource } : {}), denseImageSmoothingQuality ? { denseImageSmoothingQuality } : {}), denseCrop ? { denseCrop } : {}), pictureLayer ? { pictureLayer } : {});
}
// node_modules/html-to-image/es/chromium-scrollbar-thumb.js
var scrollbar = "::-webkit-scrollbar";
var scrollportSelector = ":root > foreignObject > :first-child > :first-child";
var partSelector = /^([#.][\w-]+)?::-webkit-scrollbar(-track|-thumb)?$/;
var opaqueColor = /^rgb\(\d+, \d+, \d+\)$/;
var pixels = /^\d+(?:\.\d+)?px$/;
var singleTrackShadow = /^rgba?\([^()]+\)(?: -?\d+(?:\.\d+)?px){4}(?: inset)?$/;
var radiusProperties = [
	"border-top-left-radius",
	"border-top-right-radius",
	"border-bottom-left-radius",
	"border-bottom-right-radius"
];
function hasStaticScrollbarStyles(panel, partCount = 3) {
	const parts = /* @__PURE__ */ new Set();
	return Array.from(document.styleSheets).concat(document.adoptedStyleSheets).every((sheet) => Array.from(sheet.cssRules).every((rule) => {
		if (!(rule instanceof CSSStyleRule) || rule.cssRules.length) return false;
		const { selectorText } = rule;
		if (selectorText.includes("::") && selectorText.includes("\\")) return false;
		if (!selectorText.toLowerCase().includes(scrollbar)) return true;
		const match = partSelector.exec(selectorText);
		if (!match) return false;
		const [, prefix, part = ""] = match;
		if (prefix && !panel.matches(prefix)) return true;
		const length = part === "-thumb" ? "height" : part ? "" : "width";
		if (Array.from(rule.style).some((name) => rule.style.getPropertyPriority(name) || name !== length && !name.startsWith("background-") && !((part === "-thumb" || part === "-track") && radiusProperties.includes(name)) && !(part === "-track" && name === "box-shadow"))) return false;
		parts.add(part);
		return true;
	})) && parts.size === partCount;
}
function readDefaultScrollbar(root, frameWidth, frameHeight) {
	if (!document.hasFocus()) return;
	const candidates = [root, ...Array.from(root.querySelectorAll("[style*=\"overflow\" i]"))];
	const scrollable = ["auto", "scroll"];
	let panel;
	for (let index = 0; index < candidates.length; index += 1) {
		const element = candidates[index];
		if (!(element instanceof HTMLElement) || ![element.style.overflowX, element.style.overflowY].some((value) => scrollable.includes(value))) continue;
		const style = getComputedStyle(element);
		const vertical = scrollable.includes(style.overflowY) && element.scrollHeight > element.clientHeight && element.offsetWidth > element.clientWidth;
		const horizontal = scrollable.includes(style.overflowX) && element.scrollWidth > element.clientWidth && element.offsetHeight > element.clientHeight;
		if (!vertical && !horizontal) continue;
		if (panel) return;
		panel = element;
	}
	if (!panel || panel.childElementCount || panel.matches(":hover, :active") || panel.assignedSlot || panel.getRootNode() !== document || panel.clientLeft || panel.clientTop || panel.offsetHeight !== panel.clientHeight || panel.scrollWidth !== panel.clientWidth) return;
	const style = getComputedStyle(panel);
	if (style.appearance !== "none" || style.borderWidth !== "0px" || style.direction !== "ltr" || style.visibility !== "visible" || style.writingMode !== "horizontal-tb" || style.resize !== "none" || style.zoom !== "1" || style.scrollbarWidth !== "auto" || style.scrollbarColor !== "auto" || style.scrollbarGutter !== "auto" || !hasStaticScrollbarStyles(panel, 0)) return;
	for (let element = panel; element; element = element.parentElement) {
		const computed = getComputedStyle(element);
		if (element.assignedSlot || [
			computed.transform,
			computed.translate,
			computed.rotate,
			computed.scale,
			computed.perspective,
			computed.offsetPath
		].some((value) => value !== "none") || computed.zoom !== "1") return;
	}
	const rect = panel.getBoundingClientRect();
	const frame = root.getBoundingClientRect();
	const width = panel.offsetWidth - panel.clientWidth;
	const { height } = rect;
	const left = rect.right - frame.left - width;
	const top = rect.top - frame.top;
	if (![
		frame.left,
		frame.top,
		rect.left,
		left,
		top,
		width,
		height
	].every(Number.isInteger) || left < 0 || top < 0 || left + width > frameWidth || top + height > frameHeight) return;
	return {
		kind: "default-readback",
		left,
		top,
		width,
		height
	};
}
function canIsolateScrollbar(node, style) {
	return style.transform === "none" && style.translate === "none" && style.rotate === "none" && style.scale === "none" && style.filter === "none" && style.backdropFilter === "none" && style.mixBlendMode === "normal" && style.clipPath === "none" && style.maskImage === "none" && style.opacity === "1" && style.visibility === "visible" && style.borderWidth === "0px" && radiusProperties.every((name) => style.getPropertyValue(name) === "0px") && ["::before", "::after"].every((part) => ["none", "normal"].includes(getComputedStyle(node, part).content)) && Array.from(node.childNodes).every((child) => {
		var _a;
		return child.nodeType !== Node.TEXT_NODE || !((_a = child.textContent) === null || _a === void 0 ? void 0 : _a.trim());
	});
}
function readChromiumThumb(root, width, height) {
	var _a;
	try {
		const chrome = /Chrome\/(156|159)\./.exec(navigator.userAgent);
		if (!chrome || !navigator.platform.startsWith("Mac") || devicePixelRatio !== 1 || ((_a = window.visualViewport) === null || _a === void 0 ? void 0 : _a.scale) !== 1 || matchMedia("(forced-colors: active)").matches || root.getRootNode() !== document) return;
		if (chrome[1] === "159") return readDefaultScrollbar(root, width, height);
		if (root.childElementCount !== 1) return;
		const panel = root.firstElementChild;
		if (!(panel instanceof HTMLDivElement) || panel.childElementCount !== 1 || panel.matches(":hover, :active") || panel.offsetWidth !== width || panel.clientHeight !== height || panel.scrollWidth !== panel.clientWidth || panel.scrollHeight <= height) return;
		const rect = panel.getBoundingClientRect();
		const rootRect = root.getBoundingClientRect();
		const content = panel.firstElementChild.getBoundingClientRect();
		const style = getComputedStyle(panel);
		if (![
			rect.x,
			rect.y,
			rect.width,
			rect.height
		].every(Number.isInteger) || rect.width !== width || rect.height !== height || rect.x !== rootRect.x || rect.y !== rootRect.y || rect.width !== rootRect.width || rect.height !== rootRect.height || content.height !== panel.scrollHeight || content.y + panel.scrollTop !== rect.top || style.transform !== "none" || style.zoom !== "1" || style.writingMode !== "horizontal-tb" || style.direction !== "ltr" || style.scrollbarColor !== "auto" || style.scrollbarWidth !== "auto" || style.scrollbarGutter !== "auto" || style.resize !== "none" || !["auto", "scroll"].includes(style.overflowY) || !hasStaticScrollbarStyles(panel)) return;
		const bar = getComputedStyle(panel, scrollbar);
		const track = getComputedStyle(panel, `${scrollbar}-track`);
		const thumb = getComputedStyle(panel, `${scrollbar}-thumb`);
		const gutterWidth = width - panel.clientWidth;
		const auto = thumb.height === "auto";
		if (gutterWidth <= 0 || Math.trunc(parseFloat(bar.width)) !== gutterWidth || !opaqueColor.test(thumb.backgroundColor) || track.backgroundImage !== "none" || thumb.backgroundImage !== "none" || track.backgroundClip !== "border-box" || thumb.backgroundClip !== "border-box" || !auto && !pixels.test(thumb.height) || !pixels.test(thumb.borderTopLeftRadius) || !radiusProperties.every((name) => thumb.getPropertyValue(name) === thumb.borderTopLeftRadius)) return;
		if (track.boxShadow !== "none") {
			if (!singleTrackShadow.test(track.boxShadow) || bar.backgroundColor !== "rgba(0, 0, 0, 0)" || bar.backgroundImage !== "none" || !canIsolateScrollbar(root, getComputedStyle(root)) || !canIsolateScrollbar(panel, style)) return;
			return {
				kind: "track-shadow",
				width: gutterWidth,
				frameWidth: width,
				height
			};
		}
		if (!opaqueColor.test(track.backgroundColor) || radiusProperties.some((name) => track.getPropertyValue(name) !== "0px")) return;
		const naturalHeight = Math.round(Math.fround(Math.fround(height / panel.scrollHeight) * height));
		const thumbHeight = auto ? naturalHeight : Math.trunc(parseFloat(thumb.height));
		const radius = Math.min(parseFloat(thumb.borderTopLeftRadius), gutterWidth / 2);
		if (!auto && thumbHeight <= naturalHeight || thumbHeight >= height || !radius) return;
		return {
			kind: "solid",
			width: gutterWidth,
			height: thumbHeight,
			autoTrackHeight: auto ? height : void 0,
			radius,
			trackColor: track.backgroundColor,
			thumbColor: thumb.backgroundColor
		};
	} catch (_b) {
		return;
	}
}
async function readAutomaticMinimum(width, options) {
	const track = 64;
	const imageWidth = width + 1;
	const id = uuid();
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${imageWidth}" height="${track}" data-hti-scrollbar-minimum=""><foreignObject width="${imageWidth}" height="${track}"><div xmlns="http://www.w3.org/1999/xhtml" id="${id}" style="width:${imageWidth}px;height:${track}px;overflow-y:scroll;overflow-x:hidden;background:white"><style>#${id}${scrollbar}{width:${width}px}#${id}${scrollbar}-track{background:white}#${id}${scrollbar}-thumb{background:red;border-radius:0}</style><div style="height:16384px"/></div></foreignObject></svg>`;
	const probe = await createImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, options);
	if (readDOMProperty(probe, "naturalWidth") !== imageWidth || readDOMProperty(probe, "naturalHeight") !== track) return 0;
	const canvas = readDOMMethod(document, "createElement")("canvas");
	writeDOMProperty(canvas, "width", imageWidth);
	writeDOMProperty(canvas, "height", track);
	const context = readDOMMethod(canvas, "getContext")("2d", { willReadFrequently: true });
	if (!context) return 0;
	readDOMMethod(context, "drawImage")(probe, 0, 0);
	const { data } = readDOMMethod(context, "getImageData")(1, 0, width, track);
	const stride = width * 4;
	let minimum = 0;
	for (let y = 0; y < track; y += 1) {
		const start = y * stride;
		const shade = data[start + 1];
		if (shade !== 0 && shade !== 255) return 0;
		for (let i = start; i < start + stride; i += 4) if (data[i] !== 255 || data[i + 1] !== shade || data[i + 2] !== shade || data[i + 3] !== 255) return 0;
		if (shade === 0) {
			if (minimum !== y) return 0;
			minimum += 1;
		}
	}
	return minimum < track ? minimum : 0;
}
async function rasterShadowScrollbar(source, bar, options) {
	const encoded = source.slice(source.indexOf(",") + 1);
	const svg = new DOMParser().parseFromString(decodeURIComponent(encoded), "image/svg+xml").documentElement;
	const foreign = svg.querySelector("foreignObject");
	const root = foreign === null || foreign === void 0 ? void 0 : foreign.firstElementChild;
	const panel = root === null || root === void 0 ? void 0 : root.firstElementChild;
	const content = panel === null || panel === void 0 ? void 0 : panel.firstElementChild;
	if (!foreign || !(root === null || root === void 0 ? void 0 : root.style) || !(panel === null || panel === void 0 ? void 0 : panel.style) || !(content === null || content === void 0 ? void 0 : content.style)) return;
	const { width, height, frameWidth } = bar;
	svg.setAttribute("data-hti-scrollbar-group", "");
	svg.setAttribute("width", String(width));
	svg.setAttribute("height", String(height));
	svg.setAttribute("viewBox", `${frameWidth - width} 0 ${width} ${height}`);
	foreign.setAttribute("width", String(frameWidth));
	foreign.setAttribute("height", String(height));
	[root, panel].forEach((box) => {
		box.style.setProperty("background", "none", "important");
		box.style.setProperty("box-shadow", "none", "important");
		box.style.setProperty("outline", "none", "important");
	});
	content.style.setProperty("opacity", "0", "important");
	const image = await createImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`, options);
	if (readDOMProperty(image, "naturalWidth") !== width || readDOMProperty(image, "naturalHeight") !== height) return;
	const canvas = readDOMMethod(document, "createElement")("canvas");
	writeDOMProperty(canvas, "width", width);
	writeDOMProperty(canvas, "height", height);
	const context = readDOMMethod(canvas, "getContext")("2d");
	if (!context) return;
	readDOMMethod(context, "drawImage")(image, 0, 0);
	const { data } = readDOMMethod(context, "getImageData")(0, 0, width, height);
	if (!data.some((channel, index) => index % 4 === 3 && channel !== 0)) return;
	const url = readDOMMethod(canvas, "toDataURL")("image/png");
	if (!url.startsWith("data:image/png;")) return;
	const selector = scrollportSelector + scrollbar;
	return `${selector}-track{box-shadow:none!important;border-radius:0!important;background:transparent url("${url}") 0 0/${width}px ${height}px no-repeat!important}${selector}-thumb{background:transparent!important}`;
}
async function rasterWithChromiumThumb(source, thumb, options) {
	const end = encodeURIComponent("</svg>");
	if (!source.endsWith(end)) return source;
	try {
		if (thumb.kind === "track-shadow") {
			const rule = await rasterShadowScrollbar(source, thumb, options);
			return rule ? source.slice(0, -12) + encodeURIComponent(`<style>${rule}</style>`) + end : source;
		}
		const { width, autoTrackHeight, trackColor, thumbColor } = thumb;
		let { height } = thumb;
		if (autoTrackHeight !== void 0) {
			const minimum = await readAutomaticMinimum(width, options);
			if (!minimum) return source;
			height = Math.max(height, minimum);
			if (height >= autoTrackHeight) return source;
		}
		const radius = Math.min(thumb.radius, height / 2);
		const canvas = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(canvas, "width", width);
		writeDOMProperty(canvas, "height", height);
		const context = readDOMMethod(canvas, "getContext")("2d");
		if (!context) return source;
		writeDOMProperty(context, "fillStyle", trackColor);
		readDOMMethod(context, "fillRect")(0, 0, width, height);
		writeDOMProperty(context, "fillStyle", thumbColor);
		readDOMMethod(context, "beginPath")();
		readDOMMethod(context, "roundRect")(0, 0, width, height, radius);
		readDOMMethod(context, "fill")();
		const url = readDOMMethod(canvas, "toDataURL")("image/png");
		if (!url.startsWith("data:image/png;")) return source;
		const rule = `${scrollportSelector}${scrollbar}-thumb{border-radius:0!important;background:transparent url("${url}") 0 0/${width}px ${height}px no-repeat!important}`;
		return source.slice(0, -12) + encodeURIComponent(`<style>${rule}</style>`) + end;
	} catch (_a) {
		return source;
	}
}
function replaceDefaultScrollbar(context, image, area) {
	try {
		const { left, top, width, height } = area;
		const canvas = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(canvas, "width", width);
		writeDOMProperty(canvas, "height", height);
		const reader = readDOMMethod(canvas, "getContext")("2d", { willReadFrequently: true });
		if (!reader) return;
		readDOMMethod(reader, "drawImage")(image, -left, -top);
		const pixels = readDOMMethod(reader, "getImageData")(0, 0, width, height);
		if (pixels.data.every((channel, index) => index % 4 !== 3 || channel === 255)) readDOMMethod(context, "putImageData")(pixels, left, top);
	} catch (_a) {}
}
// node_modules/html-to-image/es/capture-raster.js
function getContext(canvas, opaque = false, readFrequently = false) {
	const getCanvasContext = readDOMMethod(canvas, "getContext");
	const context = opaque || readFrequently ? getCanvasContext("2d", {
		alpha: !opaque,
		willReadFrequently: true
	}) : getCanvasContext("2d");
	if (!context) throw new Error("A 2D canvas context is not available");
	return context;
}
function regionPixels(region, width, height, outputWidth, outputHeight) {
	if (!region || typeof region !== "object" || width <= 0 || height <= 0 || outputWidth <= 0 || outputHeight <= 0) throw new RangeError("Canvas region must be inside the capture");
	const { x, y, width: regionWidth, height: regionHeight } = region;
	if (![
		x,
		y,
		regionWidth,
		regionHeight
	].every(Number.isFinite) || x < 0 || y < 0 || regionWidth <= 0 || regionHeight <= 0 || x > width || y > height || regionWidth > width - x || regionHeight > height - y) throw new RangeError("Canvas region must be inside the capture");
	const right = x + regionWidth;
	const bottom = y + regionHeight;
	const left = Math.floor(x * outputWidth / width);
	const top = Math.floor(y * outputHeight / height);
	const pixelWidth = Math.min(outputWidth, Math.ceil(right * outputWidth / width)) - left;
	const pixelHeight = Math.min(outputHeight, Math.ceil(bottom * outputHeight / height)) - top;
	if (![
		left,
		top,
		pixelWidth,
		pixelHeight
	].every(Number.isSafeInteger) || pixelWidth <= 0 || pixelHeight <= 0) throw new RangeError("Canvas region must contain output pixels");
	return {
		left,
		top,
		width: pixelWidth,
		height: pixelHeight
	};
}
function createCaptureRaster(snapshot, options, task) {
	const { width, height, opaqueBackgroundPossible, canvasWidth, canvasHeight, pixelRatio, nativeRatio, embeddedImagePhase, svgShapeReadback, legacyVideoViewport, insetScrollbarShadow, chromiumThumb } = snapshot;
	let solidBands = snapshot.solidBands;
	const regionRequiresFullRaster = !solidBands;
	let videoRaster = snapshot.videoRaster;
	let firefoxVideoFrame = snapshot.firefoxVideoFrame;
	let fractionalFixed = snapshot.fractionalFixed;
	let raster;
	const render = (serialized) => {
		task.check();
		if (!raster) raster = (async () => {
			var _a, _b, _c;
			task.stage("render");
			if (!width || !height || !canvasWidth || !canvasHeight) throw new Error("Cannot rasterize a zero-sized capture");
			const source = chromiumThumb && chromiumThumb.kind !== "default-readback" ? await rasterWithChromiumThumb(serialized, chromiumThumb, options) : serialized;
			task.check();
			let canvas = readDOMMethod(document, "createElement")("canvas");
			writeDOMProperty(canvas, "width", canvasWidth * pixelRatio);
			writeDOMProperty(canvas, "height", canvasHeight * pixelRatio);
			const inputWidth = readDOMProperty(canvas, "width");
			const inputHeight = readDOMProperty(canvas, "height");
			if (!options.skipAutoScale) checkCanvasDimensions(canvas);
			const outputWidth = readDOMProperty(canvas, "width");
			const outputHeight = readDOMProperty(canvas, "height");
			const autoScaled = outputWidth !== inputWidth || outputHeight !== inputHeight;
			if (autoScaled) {
				task.warn(Object.freeze({
					code: "canvas-auto-scaled",
					resource: "canvas",
					message: `Canvas scaled from ${inputWidth}×${inputHeight} to ${outputWidth}×${outputHeight}`,
					requestedWidth: inputWidth,
					requestedHeight: inputHeight,
					actualWidth: outputWidth,
					actualHeight: outputHeight
				}));
				task.check();
			}
			let videoViewport;
			if (legacyVideoViewport) {
				if (!autoScaled) videoViewport = {
					width: Math.ceil(width),
					height: Math.ceil(height)
				};
				else if ([legacyVideoViewport.width, legacyVideoViewport.height].every((size) => size > 0 && Number.isInteger(size))) videoViewport = legacyVideoViewport;
			}
			const rasterWidth = (_a = videoViewport === null || videoViewport === void 0 ? void 0 : videoViewport.width) !== null && _a !== void 0 ? _a : width;
			const rasterHeight = (_b = videoViewport === null || videoViewport === void 0 ? void 0 : videoViewport.height) !== null && _b !== void 0 ? _b : height;
			const fillScaledViewport = autoScaled && outputWidth > 0 && outputHeight > 0 && canvasWidth * height === canvasHeight * width && outputWidth * rasterHeight !== outputHeight * rasterWidth;
			const prepared = prepareRasterSnapshot(source, width, height, pixelRatio, canvasWidth, canvasHeight, nativeRatio, fillScaledViewport, videoViewport, autoScaled ? void 0 : videoRaster, autoScaled ? void 0 : firefoxVideoFrame, autoScaled ? void 0 : embeddedImagePhase, autoScaled ? void 0 : svgShapeReadback, opaqueBackgroundPossible, autoScaled ? void 0 : fractionalFixed);
			videoRaster = void 0;
			firefoxVideoFrame = void 0;
			fractionalFixed = void 0;
			const rasterSource = prepared.denseSource && await useWebKitGrid(nativeRatio) === true ? prepared.denseSource : prepared.source;
			const denseCrop = rasterSource === prepared.denseSource ? prepared.denseCrop : void 0;
			const useScrollbarReadback = insetScrollbarShadow && supportsScrollbarReadback() && !options.backgroundColor && rasterSource === source && canvasWidth === width && canvasHeight === height && [
				1,
				2,
				3
			].includes(pixelRatio) && [width, height].every((dimension) => Number.isInteger(dimension)) && width * pixelRatio <= 2048 && height * pixelRatio <= 2048 && width * height * pixelRatio * pixelRatio <= 1048576;
			task.check();
			const attempts = (_c = options.stabilizationAttempts) !== null && _c !== void 0 ? _c : 1;
			for (let attempt = 0; attempt < attempts; attempt += 1) {
				const renderSource = attempt ? rasterSource.replace(",", `,${encodeURIComponent(`<!-- html-to-image retry ${uuid()} -->`)}`) : rasterSource;
				const image = await createImage(renderSource, options);
				task.check();
				if (attempt) {
					canvas = readDOMMethod(document, "createElement")("canvas");
					writeDOMProperty(canvas, "width", outputWidth);
					writeDOMProperty(canvas, "height", outputHeight);
				}
				writeDOMProperty(readDOMProperty(canvas, "style"), "width", `${canvasWidth}px`);
				writeDOMProperty(readDOMProperty(canvas, "style"), "height", `${canvasHeight}px`);
				const ctx = getContext(canvas, prepared.opaque, prepared.readFrequently || !prepared.opaque && rasterSource === prepared.denseSource);
				if (rasterSource === prepared.denseSource && prepared.denseImageSmoothingQuality) ctx.imageSmoothingQuality = prepared.denseImageSmoothingQuality;
				if (options.backgroundColor) {
					ctx.fillStyle = options.backgroundColor;
					ctx.fillRect(0, 0, readDOMProperty(canvas, "width"), readDOMProperty(canvas, "height"));
				}
				const viewport = autoScaled ? void 0 : prepared.videoViewport;
				if (denseCrop) ctx.drawImage(image, -denseCrop.x, -denseCrop.y);
				else ctx.drawImage(image, 0, 0, viewport ? viewport.width * pixelRatio : outputWidth, viewport ? viewport.height * pixelRatio : outputHeight);
				if ((chromiumThumb === null || chromiumThumb === void 0 ? void 0 : chromiumThumb.kind) === "default-readback" && !prepared.opaque && !prepared.readFrequently && !options.backgroundColor && !autoScaled && !denseCrop && !viewport && rasterSource === source) replaceDefaultScrollbar(ctx, image, chromiumThumb);
				if (useScrollbarReadback && (prepared.opaque || isOpaqueScrollbarRaster(ctx))) {
					const pixels = await readScrollbarPixels(image, renderSource, outputWidth, outputHeight, options);
					task.check();
					if (pixels) ctx.putImageData(pixels, 0, 0);
				}
				if (prepared.pictureLayer && !prepared.opaque && !prepared.readFrequently && rasterSource === source && !useScrollbarReadback && attempt + 1 >= attempts) replaceOpaquePictureLayer(ctx, image, prepared.pictureLayer);
			}
			return {
				canvas,
				requestedWidth: inputWidth,
				requestedHeight: inputHeight
			};
		})();
		return raster;
	};
	const renderRegion = async (serialized, region) => {
		const fullWidth = Math.trunc(canvasWidth * pixelRatio);
		const fullHeight = Math.trunc(canvasHeight * pixelRatio);
		const area = regionPixels(region, width, height, fullWidth, fullHeight);
		if (!options.skipAutoScale && exceedsCanvasDimensions(area.width, area.height)) throw new RangeError("Canvas region exceeds the canvas dimension limit");
		const bands = solidBands;
		if (!bands && !options.skipAutoScale && exceedsCanvasDimensions(fullWidth, fullHeight)) throw new RangeError("This region requires a full-size raster beyond the canvas dimension limit");
		const canvas = readDOMMethod(document, "createElement")("canvas");
		writeDOMProperty(canvas, "width", area.width);
		writeDOMProperty(canvas, "height", area.height);
		const style = readDOMProperty(canvas, "style");
		writeDOMProperty(style, "width", `${region.width * canvasWidth / width}px`);
		writeDOMProperty(style, "height", `${region.height * canvasHeight / height}px`);
		if (bands) {
			task.stage("render");
			task.check();
			const context = getContext(canvas);
			const bottom = area.top + area.height;
			let start = 0;
			for (let index = 0; index < bands.length; index += 1) {
				const { end, color } = bands[index];
				if (start >= bottom) break;
				if (end > area.top) {
					const top = Math.max(start, area.top);
					context.fillStyle = color;
					context.fillRect(0, top - area.top, area.width, Math.min(end, bottom) - top);
				}
				start = end;
			}
			return canvas;
		}
		const { canvas: full } = await render(serialized);
		task.check();
		if (readDOMProperty(full, "width") !== fullWidth || readDOMProperty(full, "height") !== fullHeight) throw new RangeError("The full raster cannot preserve the region pixel scale");
		const pixels = getContext(full).getImageData(area.left, area.top, area.width, area.height);
		const regionImageData = new ImageData(new Uint8ClampedArray(pixels.data), area.width, area.height);
		getContext(canvas).putImageData(regionImageData, 0, 0);
		return canvas;
	};
	return {
		render,
		renderRegion,
		regionRequiresFullRaster,
		dispose() {
			solidBands = void 0;
			videoRaster = void 0;
			firefoxVideoFrame = void 0;
			fractionalFixed = void 0;
			raster = void 0;
		}
	};
}
// node_modules/html-to-image/es/capture-output.js
function createCaptureOutput(snapshot, options, task, release) {
	const { width, height } = snapshot;
	let svg = snapshot.svg;
	const raster = createCaptureRaster(snapshot, options, task);
	let disposed = false;
	const outputRaster = async (encode) => {
		const { canvas, requestedWidth, requestedHeight } = await raster.render(svg);
		task.check();
		const output = await encode(canvas);
		if (output != null && output !== "data:,") task.output({
			kind: "raster",
			width: readDOMProperty(canvas, "width"),
			height: readDOMProperty(canvas, "height"),
			requestedWidth,
			requestedHeight
		});
		return output;
	};
	const capture = {
		width,
		height,
		get diagnostics() {
			return Object.freeze([...task.diagnostics]);
		},
		regionRequiresFullRaster: raster.regionRequiresFullRaster,
		toSvg: () => task.run(async () => {
			task.output({
				kind: "svg",
				width,
				height
			});
			return svg;
		}),
		toCanvas: (output) => task.run(async () => {
			if (output != null && typeof output !== "object") throw new TypeError("Canvas options must be an object");
			if ((output === null || output === void 0 ? void 0 : output.region) != null && typeof output.region !== "object") throw new RangeError("Canvas region must be inside the capture");
			const region = output === null || output === void 0 ? void 0 : output.region;
			if (region) {
				const { x, y, width, height } = region;
				const input = {
					x,
					y,
					width,
					height
				};
				const canvas = await raster.renderRegion(svg, input);
				task.output({
					kind: "region",
					width: readDOMProperty(canvas, "width"),
					height: readDOMProperty(canvas, "height"),
					region: Object.freeze(input),
					requiresFullRaster: raster.regionRequiresFullRaster
				});
				return canvas;
			}
			return outputRaster((source) => {
				const canvas = readDOMMethod(readDOMProperty(source, "ownerDocument"), "createElement")("canvas");
				writeDOMProperty(canvas, "width", readDOMProperty(source, "width"));
				writeDOMProperty(canvas, "height", readDOMProperty(source, "height"));
				writeDOMProperty(readDOMProperty(canvas, "style"), "cssText", readDOMProperty(readDOMProperty(source, "style"), "cssText"));
				getContext(canvas).drawImage(source, 0, 0);
				return canvas;
			});
		}),
		toPng: () => task.run(() => outputRaster((canvas) => readDOMMethod(canvas, "toDataURL")("image/png"))),
		toJpeg: (encoding = {}) => task.run(() => outputRaster((canvas) => {
			var _a, _b;
			return readDOMMethod(canvas, "toDataURL")("image/jpeg", (_b = (_a = encoding.quality) !== null && _a !== void 0 ? _a : options.quality) !== null && _b !== void 0 ? _b : 1);
		})),
		toBlob: (encoding = {}) => task.run(() => outputRaster((canvas) => {
			var _a, _b;
			return canvasToBlob$1(canvas, {
				type: (_a = encoding.type) !== null && _a !== void 0 ? _a : options.type,
				quality: (_b = encoding.quality) !== null && _b !== void 0 ? _b : options.quality
			});
		})),
		toImageData: () => task.run(() => outputRaster((canvas) => getContext(canvas).getImageData(0, 0, readDOMProperty(canvas, "width"), readDOMProperty(canvas, "height")))),
		toPixelData: async () => (await capture.toImageData()).data,
		dispose: () => {
			if (disposed) return;
			disposed = true;
			svg = null;
			raster.dispose();
			task.dispose();
			release();
		}
	};
	return Object.freeze(capture);
}
// node_modules/html-to-image/es/solid-band-region.js
var html = "http://www.w3.org/1999/xhtml";
var defaults = Object.entries({
	display: "block",
	"writing-mode": "horizontal-tb",
	direction: "ltr",
	float: "none",
	"align-self": "auto",
	"justify-self": "auto",
	"min-width": "0px",
	"min-height": "0px",
	"max-width": "none",
	"max-height": "none",
	"aspect-ratio": "auto",
	visibility: "visible",
	opacity: "1",
	"mix-blend-mode": "normal",
	"content-visibility": "visible",
	content: "normal",
	contain: "none",
	"container-type": "normal",
	"position-anchor": ["auto", "normal"],
	"position-area": "none",
	"position-try-fallbacks": "none",
	"z-index": "auto",
	transform: "none",
	translate: "none",
	rotate: "none",
	scale: "none",
	perspective: "none",
	"offset-path": "none",
	filter: "none",
	"backdrop-filter": "none",
	clip: "auto",
	"clip-path": "none",
	"mask-image": "none",
	"mask-border-source": "none",
	"-webkit-mask-box-image-source": "none",
	"-webkit-box-reflect": "none",
	"background-image": "none",
	"background-clip": "border-box",
	"-webkit-background-clip": "border-box",
	"border-image-source": "none",
	"box-shadow": "none",
	"outline-style": "none",
	"animation-name": "none",
	"border-top-left-radius": "0px",
	"border-top-right-radius": "0px",
	"border-bottom-left-radius": "0px",
	"border-bottom-right-radius": "0px"
});
var unpaintedEdges = [
	"top",
	"right",
	"bottom",
	"left"
].flatMap((side) => [
	`margin-${side}`,
	`padding-${side}`,
	`border-${side}-width`
]);
function plainBox(node) {
	if (elementProperty(node, "namespaceURI") !== html || elementProperty(node, "localName") !== "div") return;
	const has = readDOMMethod(node, "hasAttribute");
	if (has("hidden") || has("popover")) return;
	const value = readDOMMethod(elementStyle(node), "getPropertyValue");
	if (value("display") !== "block" || value("all") || ![
		"",
		"none",
		"auto"
	].includes(value("appearance")) || ![
		"",
		"1",
		"normal"
	].includes(value("zoom")) || defaults.some(([name, initial]) => {
		const text = value(name);
		return !!text && ![initial].flat().includes(text);
	}) || unpaintedEdges.some((name) => !["", "0px"].includes(value(name)))) return;
	return value;
}
/** Record opaque, contiguous rows whose edges land on the capture's pixel grid. */
function solidBandRegions(root, width, height, outputHeight) {
	if (![
		width,
		height,
		outputHeight
	].every(Number.isSafeInteger) || outputHeight <= 0) return;
	const children = readDOMProperty(root, "children");
	const count = readDOMProperty(children, "length");
	if (!count || count !== readDOMProperty(readDOMProperty(root, "childNodes"), "length")) return;
	const value = plainBox(root);
	if (!value || value("position") !== "relative" || value("width") !== `${width}px` || value("height") !== `${height}px` || [
		"top",
		"right",
		"bottom",
		"left"
	].some((name) => ![
		"",
		"auto",
		"0px"
	].includes(value(name))) || ["overflow-x", "overflow-y"].some((name) => value(name) !== "hidden")) return;
	const bands = [];
	let top = 0;
	for (let index = 0; index < count; index += 1) {
		const child = readDOMProperty(children, index);
		if (readDOMProperty(child, "firstChild")) return;
		const row = plainBox(child);
		if (!row || row("position") !== "absolute" || row("width") !== `${width}px` || row("left") !== "0px" || row("top") !== `${top}px` || ["overflow-x", "overflow-y"].some((name) => !["", "visible"].includes(row(name)))) return;
		const size = row("height");
		const color = row("background-color");
		if (!/^[1-9]\d*px$/.test(size) || !/^rgb\(\d+, \d+, \d+\)$/.test(color)) return;
		top += parseInt(size, 10);
		const end = top * outputHeight / height;
		if (top > height || !Number.isInteger(end)) return;
		bands.push({
			end,
			color
		});
	}
	return top === height ? bands : void 0;
}
// node_modules/html-to-image/es/capture.js
async function createCapture(node, options, task, release = () => {}) {
	let rootLayout;
	let firefoxVideo;
	try {
		return await task.run(async () => {
			var _a, _b, _c, _d, _e, _f, _g, _h;
			const source = node;
			const html = elementProperty(source, "namespaceURI") === "http://www.w3.org/1999/xhtml";
			const viewport = html ? prepareDocumentViewport(source, options) : void 0;
			const dimensions = viewport ? {
				width: viewport.width,
				height: viewport.height,
				legacyVideoViewport: void 0
			} : getImageSize(source, options);
			const { width, height } = dimensions;
			const pixelRatio = (_a = options.pixelRatio) !== null && _a !== void 0 ? _a : getPixelRatio();
			const nativeRatio = sourceWebKitRatio(node);
			const allowFractionalFixed = supportedSafari272() && !navigator.platform.startsWith("Mac") && nativeRatio === 3 && pixelRatio === 3 && ((_b = options.canvasWidth) !== null && _b !== void 0 ? _b : width) === width && ((_c = options.canvasHeight) !== null && _c !== void 0 ? _c : height) === height && (options.onClone != null || options.onCloneNode != null);
			const canvasWidth = (_d = options.canvasWidth) !== null && _d !== void 0 ? _d : width;
			const canvasHeight = (_e = options.canvasHeight) !== null && _e !== void 0 ? _e : height;
			if ([
				width,
				height,
				canvasWidth,
				canvasHeight
			].some((value) => !Number.isFinite(value) || value < 0) || !Number.isFinite(pixelRatio) || pixelRatio <= 0) throw new Error("Capture dimensions must be finite and non-negative; pixelRatio must be positive");
			task.stage("clone");
			const plugins = options.plugins || [];
			const hasCloneCallbacks = options.onClone || options.onCloneNode || plugins.some(({ transformClone }) => transformClone);
			const chromiumThumb = html && !viewport && pixelRatio === 1 && canvasWidth === width && canvasHeight === height && width <= 2048 && height <= 2048 && options.width == null && options.height == null && !hasCloneCallbacks && !options.filter && !options.includeStyleProperties && !options.stylePropertiesForNode && !Object.keys(options.style || {}).length ? readChromiumThumb(source, width, height) : void 0;
			task.svgShapeGrid = canvasWidth === width && canvasHeight === height && pixelRatio === nativeRatio && !options.onClone && !options.onCloneNode && !((_f = options.plugins) === null || _f === void 0 ? void 0 : _f.length) && !options.includeStyleProperties && !Object.keys(options.style || {}).length ? sourceWebKitSVGShapeGrid(source, width, height, nativeRatio) : void 0;
			const embeddedImagePhase = pixelRatio === nativeRatio && canvasWidth === width && canvasHeight === height && !hasCloneCallbacks && !Object.keys(options.style || {}).length ? sourceWebKitImagePhase(source, width, height, nativeRatio, !options.includeStyleProperties && !options.stylePropertiesForNode) : void 0;
			selectVideoRaster(source, options, width, height, nativeRatio, pixelRatio);
			if (html && !viewport && canvasWidth === width && canvasHeight === height) firefoxVideo = observeFirefoxVideo(source, task, width, height, pixelRatio);
			rootLayout = html ? prepareRootLayout(source, options, viewport, allowFractionalFixed) : void 0;
			const root = await cloneNode(source, options, true, false, void 0, rootLayout);
			firefoxVideo === null || firefoxVideo === void 0 || firefoxVideo.rememberClone(root);
			const cloneDocument = readDOMProperty(root, "ownerDocument");
			applyStyle(root, options);
			task.stage("transform");
			const context = Object.freeze({
				root,
				signal: task.context.signal
			});
			if (options.onClone) await options.onClone(context);
			for (let i = 0; i < plugins.length; i += 1) {
				task.check();
				await ((_h = (_g = plugins[i]).transformClone) === null || _h === void 0 ? void 0 : _h.call(_g, context));
			}
			const fixedHooks = rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.fixedHooks;
			if (fixedHooks) {
				finishFixedHookInsets(fixedHooks, source, root, options);
				task.recordFractionalFixed(fixedHooks.fractional);
			}
			task.stage("resources");
			await ensureSVGSymbols(node, root, options);
			task.clearInheritedStyles();
			await embedWebFonts(root, options, node);
			task.cssAnimations.prepareSources(root, (copy) => task.getCloneSource(copy));
			task.clearCloneSources();
			task.check();
			await embedImages(root, options);
			const styles = task.getClonedStyles(root);
			const clonedStyles = await embedClonedStyles(styles.text, cloneDocument, options);
			task.stage("serialize");
			finishMarginCascade(rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.cascade, root);
			finishContentVisibility(rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.visibility, root);
			finishRetainedInsets(rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.retainedInsets, root);
			const preserveInsetOrder = Boolean(hasCloneCallbacks || Object.keys(options.style || {}).length);
			const firefoxVideoFrame = firefoxVideo === null || firefoxVideo === void 0 ? void 0 : firefoxVideo.finish(root);
			firefoxVideo = void 0;
			const rasterRoot = wrapDocumentViewport(root, viewport);
			const svgTransform = task.getSVGTransform();
			const solidBands = rasterRoot === root && !clonedStyles && !svgTransform && !preserveInsetOrder && !options.includeStyleProperties && !options.stylePropertiesForNode && !chromiumThumb && !styles.insetScrollbarShadow && !firefoxVideoFrame ? solidBandRegions(root, width, height, Math.trunc(canvasHeight * pixelRatio)) : void 0;
			const svg = await nodeToDataURL(rasterRoot, width, height, cloneDocument, clonedStyles, svgTransform, preserveInsetOrder);
			task.check();
			const snapshot = {
				svg,
				solidBands,
				opaqueBackgroundPossible: !!svgTransform || mayHaveOpaqueBackground(rasterRoot),
				width,
				height,
				canvasWidth,
				canvasHeight,
				pixelRatio,
				nativeRatio,
				embeddedImagePhase,
				svgShapeReadback: task.svgShapePaint ? task.svgShapeGrid : void 0,
				fractionalFixed: task.fractionalFixed.size ? new Map(task.fractionalFixed) : void 0,
				legacyVideoViewport: preserveInsetOrder ? void 0 : dimensions.legacyVideoViewport,
				insetScrollbarShadow: styles.insetScrollbarShadow,
				videoRaster: takeVideoRaster(options),
				firefoxVideoFrame,
				chromiumThumb: chromiumThumb && JSON.stringify(chromiumThumb) === JSON.stringify(readChromiumThumb(source, width, height)) ? chromiumThumb : void 0
			};
			task.clearSnapshotResources();
			return createCaptureOutput(snapshot, options, task, release);
		});
	} catch (error) {
		task.dispose();
		release();
		throw error;
	} finally {
		firefoxVideo === null || firefoxVideo === void 0 || firefoxVideo.stop();
		takeVideoRaster(options);
		disposeMarginCascade(rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.cascade);
		disposeContentVisibility(rootLayout === null || rootLayout === void 0 ? void 0 : rootLayout.visibility);
	}
}
// node_modules/html-to-image/es/renderer.js
function createRenderer(defaults = {}) {
	const configuration = copyOptions(defaults);
	const tasks = /* @__PURE__ */ new Set();
	const captures = /* @__PURE__ */ new Map();
	let disposed = false;
	const start = (options) => {
		if (disposed) throw new Error("Renderer has been disposed");
		const task = new CaptureTask(copyOptions(configuration, options));
		tasks.add(task);
		return task;
	};
	const releaseTask = (task) => {
		tasks.delete(task);
		captures.delete(task);
	};
	const capture = async (node, options = {}) => {
		const task = start(options);
		const result = await createCapture(node, task.options, task, releaseTask.bind(void 0, task));
		if (disposed || task.context.signal.aborted) {
			result.dispose();
			throw task.context.signal.aborted ? task.context.signal.reason : /* @__PURE__ */ new Error("Renderer has been disposed");
		}
		captures.set(task, result);
		return result;
	};
	const output = async (node, options, encode) => {
		const snapshot = await capture(node, options);
		try {
			return await encode(snapshot);
		} finally {
			snapshot.dispose();
		}
	};
	return Object.freeze({
		capture,
		toSvg: (node, options = {}) => output(node, options, (snapshot) => snapshot.toSvg()),
		toCanvas: (node, options = {}) => output(node, options, (snapshot) => snapshot.toCanvas()),
		toPng: (node, options = {}) => output(node, options, (snapshot) => snapshot.toPng()),
		toJpeg: (node, options = {}) => output(node, options, (snapshot) => snapshot.toJpeg()),
		toBlob: (node, options = {}) => output(node, options, (snapshot) => snapshot.toBlob()),
		toPixelData: (node, options = {}) => output(node, options, (snapshot) => snapshot.toPixelData()),
		toImageData: (node, options = {}) => output(node, options, (snapshot) => snapshot.toImageData()),
		getFontEmbedCSS: async (node, options = {}) => {
			const task = start(options);
			try {
				return await task.run(() => getWebFontCSS(node, task.options));
			} finally {
				task.dispose();
				tasks.delete(task);
			}
		},
		dispose: () => {
			if (disposed) return;
			disposed = true;
			captures.forEach((snapshot) => snapshot.dispose());
			tasks.forEach((task) => task.dispose());
			captures.clear();
			tasks.clear();
		}
	});
}
// node_modules/html-to-image/es/index.js
var renderer = createRenderer();
function toPng(node, options = {}) {
	return renderer.toPng(node, options);
}
function toJpeg(node, options = {}) {
	return renderer.toJpeg(node, options);
}
// src/constants/retroSmsPresets.ts
var RETRO_FONT_OPTIONS = [
	{
		id: "pixelify",
		label: "Pixelify + Bengali",
		family: "'Pixelify Sans', 'Noto Sans Bengali', sans-serif",
		hint: "Chunky retro pixels with clean Bengali shaping"
	},
	{
		id: "vt323",
		label: "VT323 Terminal",
		family: "'VT323', 'Noto Sans Bengali', monospace",
		hint: "Tall vintage Nokia / CRT terminal feel"
	},
	{
		id: "press-start",
		label: "Press Start 2P",
		family: "'Press Start 2P', 'Noto Sans Bengali', monospace",
		hint: "Classic 8-bit bitmap display"
	},
	{
		id: "pixel-operator",
		label: "Silkscreen Pixel",
		family: "'Silkscreen', 'Noto Sans Bengali', monospace",
		hint: "Sharp Pixel Operator-style LCD glyphs"
	},
	{
		id: "noto-bengali",
		label: "Noto Sans Bengali",
		family: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif",
		hint: "Maximum Bengali legibility and bold conjuncts"
	},
	{
		id: "caveat",
		label: "Hand Signature",
		family: "'Caveat', 'Noto Sans Bengali', cursive",
		hint: "Soft handwritten style for bottom signatures"
	}
];
function getRetroFontFamily(fontId) {
	return RETRO_FONT_OPTIONS.find((f) => f.id === fontId)?.family || "'Pixelify Sans', 'Noto Sans Bengali', sans-serif";
}
var RETRO_THEME_PRESETS = [
	{
		id: "nokia-orange",
		name: "Classic Nokia Orange",
		description: "Warm amber-orange backlit LCD from the reference screen",
		accentHex: "#FF9800",
		textColor: "#0B0702",
		background: {
			mode: "radial",
			color1: "#FFC91C",
			color2: "#FF9500",
			color3: "#E46A00",
			angle: 180,
			brightness: 100
		}
	},
	{
		id: "amber-gold",
		name: "Amber Gold",
		description: "Rich honey-gold phosphor glow",
		accentHex: "#F59E0B",
		textColor: "#140C00",
		background: {
			mode: "radial",
			color1: "#FFE066",
			color2: "#F5A623",
			color3: "#B45309",
			angle: 165,
			brightness: 100
		}
	},
	{
		id: "vintage-green",
		name: "Vintage Green",
		description: "Authentic Nokia 3310 olive-lime LCD",
		accentHex: "#86B300",
		textColor: "#111A06",
		background: {
			mode: "radial",
			color1: "#B8D470",
			color2: "#9AB855",
			color3: "#748F3A",
			angle: 180,
			brightness: 100
		}
	},
	{
		id: "neon-green",
		name: "Neon Green",
		description: "High-contrast emerald retro matrix screen",
		accentHex: "#22C55E",
		textColor: "#031208",
		background: {
			mode: "gradient2",
			color1: "#6EFF9A",
			color2: "#16C65A",
			color3: "#059669",
			angle: 160,
			brightness: 98
		}
	},
	{
		id: "retro-yellow",
		name: "Retro Yellow",
		description: "Sunny warm canary LCD panel",
		accentHex: "#EAB308",
		textColor: "#121000",
		background: {
			mode: "radial",
			color1: "#FFF066",
			color2: "#F7C927",
			color3: "#C89200",
			angle: 180,
			brightness: 100
		}
	},
	{
		id: "dark-amber",
		name: "Dark Amber",
		description: "Deep burnt copper phosphor screen",
		accentHex: "#D97706",
		textColor: "#FFE0A3",
		background: {
			mode: "gradient3",
			color1: "#451A03",
			color2: "#2B1002",
			color3: "#140700",
			angle: 145,
			brightness: 105
		}
	},
	{
		id: "blood-orange",
		name: "Blood Orange",
		description: "Bold sunset crimson-tangerine backlight",
		accentHex: "#F97316",
		textColor: "#0D0400",
		background: {
			mode: "radial",
			color1: "#FF9B26",
			color2: "#F9530B",
			color3: "#B91C1C",
			angle: 180,
			brightness: 100
		}
	},
	{
		id: "classic-mono",
		name: "Classic Monochrome",
		description: "Silver-gray backlit monochrome display",
		accentHex: "#9CA3AF",
		textColor: "#111317",
		background: {
			mode: "radial",
			color1: "#E5E7EB",
			color2: "#CBD5E1",
			color3: "#94A3B8",
			angle: 180,
			brightness: 100
		}
	}
];
var DEFAULT_BENGALI_SMS = `সময় না কাটলে
চুপ দিয়ে যা খান
তবুও একজনের
কথা অন্য জনকে
লাগবেন nah`;
var DEFAULT_RETRO_DESIGN = {
	name: "Classic Orange Nokia",
	background: {
		mode: "radial",
		color1: "#FFC91C",
		color2: "#FF9500",
		color3: "#E46A00",
		angle: 180,
		brightness: 100,
		themeId: "nokia-orange"
	},
	text: {
		content: DEFAULT_BENGALI_SMS,
		fontId: "pixelify",
		align: "center",
		fontSize: 28,
		lineHeight: 1.55,
		letterSpacing: .2,
		offsetX: 0,
		offsetY: 0,
		color: "#0B0702",
		bold: true,
		pixelEffect: true,
		visible: true
	},
	footer: {
		signature: "Tukutuku",
		signatureFontId: "pixelify",
		signatureSize: 22,
		signatureOffsetX: 0,
		signatureOffsetY: 0,
		signatureColor: "#0B0702",
		signatureVisible: true,
		menuLabel: "Menu",
		backLabel: "Back",
		showSoftkeys: true,
		visible: true
	},
	statusBar: {
		visible: true,
		showSignal: true,
		signalStrength: 4,
		showNetwork: false,
		networkLabel: "2G",
		showMessage: true,
		showBattery: true,
		batteryPercent: 85,
		showBatteryPercent: false,
		showClock: true,
		clockFormat: "24h",
		clockValue: "10:34",
		useLiveClock: false,
		iconColor: "#0B0702",
		scale: 1
	},
	image: null,
	effects: {
		visible: true,
		borderRadius: 28,
		screenWidth: 400,
		screenHeight: 400,
		padding: 26,
		textShadow: 1,
		pixelGrid: 12,
		screenTexture: 16,
		scanlines: 8,
		noise: 8,
		brightness: 102,
		contrast: 106,
		screenGlow: 36,
		vintageDistortion: 62,
		blackBackdrop: true,
		backdropColor: "#000000",
		perspectiveX: 0,
		perspectiveY: 0
	}
};
var RETRO_TEMPLATE_PRESETS = [
	{
		id: "classic-orange-nokia",
		name: "Classic Orange Nokia",
		category: "Reference",
		patch: {
			name: "Classic Orange Nokia",
			background: {
				...RETRO_THEME_PRESETS[0].background,
				themeId: "nokia-orange"
			},
			text: {
				content: DEFAULT_BENGALI_SMS,
				color: "#0B0702",
				fontId: "pixelify",
				fontSize: 28,
				lineHeight: 1.55,
				bold: true,
				pixelEffect: true,
				align: "center"
			},
			footer: {
				signature: "Tukutuku",
				signatureColor: "#0B0702",
				signatureFontId: "pixelify",
				menuLabel: "Menu",
				backLabel: "Back",
				signatureVisible: true,
				showSoftkeys: true
			},
			statusBar: {
				iconColor: "#0B0702",
				clockValue: "10:34",
				showSignal: true,
				showMessage: true,
				showBattery: true
			},
			effects: {
				vintageDistortion: 62,
				blackBackdrop: true,
				screenGlow: 36,
				pixelGrid: 12,
				scanlines: 8
			}
		}
	},
	{
		id: "bengali-sad-sms",
		name: "Bengali Sad SMS",
		category: "Mood",
		patch: {
			name: "Bengali Sad SMS",
			background: {
				mode: "radial",
				color1: "#FFB347",
				color2: "#E07A00",
				color3: "#9C4200",
				angle: 180,
				brightness: 94,
				themeId: "amber-gold"
			},
			text: {
				content: "নীরবতা অনেক কথা বলে\nযদি কেউ শুনতে জানে\nসবাই ব্যস্ত নিজের মতো\nকে রাখে কার খবর আর",
				color: "#0A0602",
				fontId: "noto-bengali",
				fontSize: 24,
				lineHeight: 1.72,
				bold: true,
				align: "center"
			},
			footer: {
				signature: "Broken Heart",
				signatureColor: "#0A0602",
				signatureFontId: "caveat",
				menuLabel: "Menu",
				backLabel: "Back"
			},
			statusBar: {
				iconColor: "#0A0602",
				clockValue: "02:17",
				signalStrength: 2
			},
			effects: {
				screenGlow: 28,
				scanlines: 18,
				noise: 16,
				vintageDistortion: 55
			}
		}
	},
	{
		id: "love-message",
		name: "Love Message",
		category: "Romantic",
		patch: {
			name: "Love Message",
			background: {
				mode: "gradient2",
				color1: "#FFD54F",
				color2: "#FF7043",
				color3: "#E64A19",
				angle: 150,
				brightness: 102,
				themeId: "blood-orange"
			},
			text: {
				content: "তোমার হাসিতেই\nআমার সকাল শুরু\nতুমি পাশে থাকলে\nপৃথিবীটা সুন্দর লাগে",
				color: "#170602",
				fontId: "noto-bengali",
				fontSize: 25,
				lineHeight: 1.7,
				bold: true,
				align: "center"
			},
			footer: {
				signature: "Yours Forever",
				signatureColor: "#170602",
				signatureFontId: "caveat",
				menuLabel: "Read",
				backLabel: "Save"
			},
			statusBar: {
				iconColor: "#170602",
				clockValue: "21:14",
				showMessage: true,
				signalStrength: 4
			},
			effects: {
				screenGlow: 42,
				vintageDistortion: 50,
				scanlines: 6
			}
		}
	},
	{
		id: "attitude-sms",
		name: "Attitude SMS",
		category: "Bold",
		patch: {
			name: "Attitude SMS",
			background: {
				mode: "radial",
				color1: "#FF9800",
				color2: "#F4511E",
				color3: "#9E1B0B",
				angle: 180,
				brightness: 100,
				themeId: "blood-orange"
			},
			text: {
				content: "সময় না কাটলে কাটা\nচামুচ দিয়ে চা খান\nতবুও একজনের\nকথা অন্য জনকে\nলাগাবেন nah",
				color: "#090400",
				fontId: "pixelify",
				fontSize: 27,
				lineHeight: 1.56,
				bold: true,
				pixelEffect: true,
				align: "center"
			},
			footer: {
				signature: "No Excuses",
				signatureColor: "#090400",
				signatureFontId: "pixel-operator",
				menuLabel: "Menu",
				backLabel: "Back"
			},
			statusBar: {
				iconColor: "#090400",
				clockValue: "11:11",
				batteryPercent: 100
			},
			effects: {
				contrast: 115,
				screenGlow: 40,
				vintageDistortion: 64
			}
		}
	},
	{
		id: "fsl-trader-signature",
		name: "FSL Trader Signature",
		category: "Creator",
		patch: {
			name: "FSL Trader Signature",
			background: {
				mode: "gradient3",
				color1: "#451A03",
				color2: "#1C0A00",
				color3: "#090400",
				angle: 160,
				brightness: 108,
				themeId: "dark-amber"
			},
			text: {
				content: "PATIENCE PAYS\nDISCIPLINE WINS\n\nFollow the chart.\nRespect the risk.",
				color: "#FFBF47",
				fontId: "vt323",
				fontSize: 31,
				lineHeight: 1.32,
				letterSpacing: 1,
				bold: false,
				align: "center"
			},
			footer: {
				signature: "FSL TRADER",
				signatureColor: "#FFA000",
				signatureFontId: "pixel-operator",
				signatureSize: 18,
				menuLabel: "Trades",
				backLabel: "Exit"
			},
			statusBar: {
				iconColor: "#FFBF47",
				clockValue: "09:30",
				showNetwork: true,
				networkLabel: "4G",
				showBatteryPercent: true
			},
			effects: {
				screenGlow: 45,
				scanlines: 24,
				pixelGrid: 18,
				vintageDistortion: 44
			}
		}
	},
	{
		id: "faiza-ai-retro",
		name: "FAIZA AI Retro",
		category: "Brand",
		patch: {
			name: "FAIZA AI Retro",
			background: {
				mode: "radial",
				color1: "#FFC933",
				color2: "#FF8A00",
				color3: "#CC5500",
				angle: 180,
				brightness: 100,
				themeId: "nokia-orange"
			},
			text: {
				content: "HELLO HUMAN.\nFAIZA AI ONLINE.\n\nDeveloped by\nFaisal Ahmed",
				color: "#0A0600",
				fontId: "pixel-operator",
				fontSize: 22,
				lineHeight: 1.6,
				letterSpacing: .4,
				bold: true,
				align: "center"
			},
			footer: {
				signature: "FAIZA AI",
				signatureColor: "#0A0600",
				signatureFontId: "pixel-operator",
				signatureSize: 16,
				menuLabel: "Chat",
				backLabel: "Sleep"
			},
			statusBar: {
				iconColor: "#0A0600",
				clockValue: "20:26",
				showNetwork: true,
				networkLabel: "AI",
				signalStrength: 4
			},
			effects: {
				scanlines: 14,
				pixelGrid: 20,
				screenGlow: 34,
				vintageDistortion: 58
			}
		}
	},
	{
		id: "vintage-green",
		name: "Vintage Green",
		category: "Classic",
		patch: {
			name: "Vintage Green",
			background: {
				...RETRO_THEME_PRESETS[2].background,
				themeId: "vintage-green"
			},
			text: {
				content: "1 New Message\n\nCall me when\nyou are free!\n- Old Friend",
				color: "#111A06",
				fontId: "vt323",
				fontSize: 32,
				lineHeight: 1.32,
				bold: false,
				align: "center"
			},
			footer: {
				signature: "Nokia 3310",
				signatureColor: "#111A06",
				signatureFontId: "pixel-operator",
				signatureSize: 15,
				menuLabel: "Options",
				backLabel: "Clear"
			},
			statusBar: {
				iconColor: "#111A06",
				clockValue: "16:45",
				signalStrength: 3,
				showMessage: true
			},
			effects: {
				pixelGrid: 28,
				screenTexture: 22,
				scanlines: 12,
				screenGlow: 20,
				vintageDistortion: 46
			}
		}
	},
	{
		id: "black-and-amber",
		name: "Black & Amber",
		category: "Dark",
		patch: {
			name: "Black & Amber",
			background: {
				...RETRO_THEME_PRESETS[5].background,
				themeId: "dark-amber"
			},
			text: {
				content: "রাত যত গভীর হয়\nস্বপ্ন তত স্পষ্ট হয়।\n\nKeep building.",
				color: "#FFB833",
				fontId: "pixelify",
				fontSize: 25,
				lineHeight: 1.62,
				bold: true,
				align: "center"
			},
			footer: {
				signature: "Faisal Ahmed",
				signatureColor: "#FFA000",
				signatureFontId: "vt323",
				signatureSize: 24,
				menuLabel: "Menu",
				backLabel: "Lock"
			},
			statusBar: {
				iconColor: "#FFB833",
				clockValue: "03:14",
				showBatteryPercent: true,
				batteryPercent: 42
			},
			effects: {
				scanlines: 20,
				pixelGrid: 18,
				noise: 12,
				screenGlow: 42,
				vintageDistortion: 48
			}
		}
	},
	{
		id: "minimal-pixel",
		name: "Minimal Pixel",
		category: "Minimal",
		patch: {
			name: "Minimal Pixel",
			background: {
				...RETRO_THEME_PRESETS[7].background,
				themeId: "classic-mono"
			},
			text: {
				content: "Less noise.\nMore focus.",
				color: "#111317",
				fontId: "press-start",
				fontSize: 18,
				lineHeight: 1.9,
				letterSpacing: .6,
				bold: false,
				align: "center"
			},
			footer: {
				signature: "Studio",
				signatureColor: "#111317",
				signatureFontId: "pixel-operator",
				signatureSize: 14,
				menuLabel: "Menu",
				backLabel: "Back"
			},
			statusBar: {
				iconColor: "#111317",
				clockValue: "08:00",
				showMessage: false,
				signalStrength: 4
			},
			effects: {
				pixelGrid: 16,
				scanlines: 6,
				screenGlow: 14,
				vintageDistortion: 26,
				borderRadius: 20
			}
		}
	},
	{
		id: "custom-blank-screen",
		name: "Custom Blank Screen",
		category: "Blank",
		patch: {
			name: "Untitled Design",
			background: {
				...RETRO_THEME_PRESETS[0].background,
				themeId: "nokia-orange"
			},
			text: {
				content: "Write your message here...",
				color: "#0B0702",
				fontId: "pixelify",
				fontSize: 26,
				lineHeight: 1.6,
				bold: true,
				align: "center"
			},
			footer: {
				signature: "Your Name",
				signatureColor: "#0B0702",
				signatureFontId: "pixelify",
				menuLabel: "Menu",
				backLabel: "Back"
			},
			statusBar: {
				iconColor: "#0B0702",
				clockValue: "12:00",
				showMessage: true,
				signalStrength: 4,
				batteryPercent: 100
			},
			effects: {
				vintageDistortion: 55,
				screenGlow: 30,
				pixelGrid: 10,
				scanlines: 6
			}
		}
	}
];
function buildScreenBackgroundCss(bg) {
	const c1 = bg.color1 || "#FFC91C";
	const c2 = bg.color2 || "#FF9500";
	const c3 = bg.color3 || "#E46A00";
	const angle = Number.isFinite(bg.angle) ? bg.angle : 180;
	switch (bg.mode) {
		case "solid": return c2 || c1;
		case "gradient2": return `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 100%)`;
		case "gradient3": return `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)`;
		default: return `radial-gradient(ellipse 76% 74% at 50% 50%, ${c1} 0%, ${c2} 58%, ${c3} 100%)`;
	}
}
function formatRetroClock(clockValue, format) {
	const cleaned = (clockValue || "10:34").trim();
	const match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
	if (!match) return cleaned.slice(0, 8);
	const h = Math.min(23, Math.max(0, Number(match[1])));
	const m = Math.min(59, Math.max(0, Number(match[2])));
	const mm = String(m).padStart(2, "0");
	if (format === "24h") return `${String(h).padStart(2, "0")}:${mm}`;
	const suffix = h >= 12 ? "PM" : "AM";
	return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${suffix}`;
}
function getBatteryBars(percent) {
	const p = Math.max(0, Math.min(100, percent));
	if (p <= 8) return 0;
	if (p <= 30) return 1;
	if (p <= 55) return 2;
	if (p <= 80) return 3;
	return 4;
}
function applyTemplateToDesign(current, template) {
	return {
		...current,
		name: template.patch.name ?? current.name,
		background: {
			...current.background,
			...template.patch.background || {}
		},
		text: {
			...current.text,
			...template.patch.text || {}
		},
		footer: {
			...current.footer,
			...template.patch.footer || {}
		},
		statusBar: {
			...current.statusBar,
			...template.patch.statusBar || {}
		},
		effects: {
			...current.effects,
			...template.patch.effects || {}
		}
	};
}
function cloneDesign(design) {
	return {
		name: design.name,
		background: { ...design.background },
		text: { ...design.text },
		footer: { ...design.footer },
		statusBar: { ...design.statusBar },
		image: design.image ? { ...design.image } : null,
		effects: { ...design.effects }
	};
}
/**
* Generates an authentic barrel-curved pillow SVG path in objectBoundingBox (0..1) coordinates
* matching the classic curved orange Nokia LCD screen shape.
*/
function buildBarrelClipPathD(distortionPercent) {
	const d = Math.max(0, Math.min(100, distortionPercent)) / 100;
	const insetX = Number((.055 * d).toFixed(4));
	const insetY = Number((.042 * d).toFixed(4));
	const topCtrlY = Number((-.024 * d).toFixed(4));
	const bottomCtrlY = Number((1 + .024 * d).toFixed(4));
	const leftCtrlX = Number((-.028 * d).toFixed(4));
	const rightCtrlX = Number((1 + .028 * d).toFixed(4));
	return [
		`M ${insetX} ${insetY}`,
		`Q 0.5 ${topCtrlY} ${1 - insetX} ${insetY}`,
		`Q ${rightCtrlX} 0.5 ${1 - insetX} ${1 - insetY}`,
		`Q 0.5 ${bottomCtrlY} ${insetX} ${1 - insetY}`,
		`Q ${leftCtrlX} 0.5 ${insetX} ${insetY}`,
		"Z"
	].join(" ");
}
// src/services/retroSmsExport.ts
function slugifyFileName(name) {
	return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "faiza-retro-sms";
}
function getExportMimeType(format) {
	return format === "jpeg" ? "image/jpeg" : "image/png";
}
function formatFileSize(bytes) {
	const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
	if (safe < 1024) return `${Math.round(safe)} B`;
	if (safe < 1048576) return `${(safe / 1024).toFixed(1)} KB`;
	return `${(safe / 1048576).toFixed(2)} MB`;
}
function dataUrlToBlob(dataUrl) {
	const commaIdx = dataUrl.indexOf(",");
	if (commaIdx === -1) throw new Error("Invalid image data URL.");
	const header = dataUrl.slice(0, commaIdx);
	const body = dataUrl.slice(commaIdx + 1);
	const mimeType = header.match(/data:([^;]+)/i)?.[1] || "image/png";
	if (/;base64/i.test(header)) {
		const binaryStr = atob(body);
		const len = binaryStr.length;
		const bytes = new Uint8Array(len);
		for (let i = 0; i < len; i += 1) bytes[i] = binaryStr.charCodeAt(i);
		return new Blob([bytes], { type: mimeType });
	}
	return new Blob([decodeURIComponent(body)], { type: mimeType });
}
function canvasToBlob(canvas, mimeType, quality) {
	return new Promise((resolve, reject) => {
		if (typeof canvas.toBlob === "function") {
			canvas.toBlob((blob) => {
				if (blob && blob.size > 0) resolve(blob);
				else try {
					resolve(dataUrlToBlob(canvas.toDataURL(mimeType, quality)));
				} catch (err) {
					reject(err instanceof Error ? err : /* @__PURE__ */ new Error("Failed to encode canvas image."));
				}
			}, mimeType, quality);
			return;
		}
		try {
			resolve(dataUrlToBlob(canvas.toDataURL(mimeType, quality)));
		} catch (err) {
			reject(err instanceof Error ? err : /* @__PURE__ */ new Error("Failed to encode canvas image."));
		}
	});
}
function loadImageElement(src) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => resolve(img);
		img.onerror = () => reject(/* @__PURE__ */ new Error("Failed to decode rendered screen image."));
		img.src = src;
	});
}
async function waitForFontsWithTimeout(timeoutMs = 1500) {
	if (typeof document === "undefined" || !document.fonts?.ready) return;
	await Promise.race([document.fonts.ready.catch(() => void 0), new Promise((resolve) => {
		window.setTimeout(resolve, timeoutMs);
	})]);
}
/**
* Reliable Blob URL download helper. Avoids large base64 data: URLs which mobile Chrome,
* iOS Safari, and sandboxed iframes frequently ignore or drop.
*/
function triggerBlobDownload(blob, filename) {
	if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return false;
	try {
		const objectUrl = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = objectUrl;
		link.download = filename;
		link.rel = "noopener";
		link.style.display = "none";
		document.body.appendChild(link);
		link.click();
		window.setTimeout(() => {
			if (link.parentNode) link.parentNode.removeChild(link);
		}, 300);
		window.setTimeout(() => {
			URL.revokeObjectURL(objectUrl);
		}, 6e4);
		return true;
	} catch {
		return false;
	}
}
function canShareImageFiles(mimeType = "image/png") {
	if (typeof navigator === "undefined" || typeof File === "undefined") return false;
	if (typeof navigator.share !== "function") return false;
	if (typeof navigator.canShare !== "function") return true;
	try {
		const probe = new File([new Uint8Array([1])], `probe.${mimeType === "image/jpeg" ? "jpg" : "png"}`, { type: mimeType });
		return navigator.canShare({ files: [probe] });
	} catch {
		return false;
	}
}
async function shareExportedImage(blob, filename, mimeType) {
	if (typeof navigator === "undefined" || typeof File === "undefined" || typeof navigator.share !== "function") return {
		shared: false,
		supported: false,
		cancelled: false
	};
	const file = new File([blob], filename, { type: mimeType });
	if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [file] })) return {
		shared: false,
		supported: false,
		cancelled: false
	};
	try {
		await navigator.share({
			files: [file],
			title: filename
		});
		return {
			shared: true,
			supported: true,
			cancelled: false
		};
	} catch (err) {
		if ((err instanceof Error ? err.name : "") === "AbortError") return {
			shared: false,
			supported: true,
			cancelled: true
		};
		return {
			shared: false,
			supported: true,
			cancelled: false
		};
	}
}
function getExportDimensions(settings, screenWidth, screenHeight, blackBackdrop) {
	const baseW = settings.scope === "framed" && blackBackdrop ? screenWidth + 64 : screenWidth;
	const baseH = settings.scope === "framed" && blackBackdrop ? screenHeight + 64 : screenHeight;
	if (settings.preset === "wallpaper") return {
		width: 1080,
		height: 1920
	};
	if (settings.preset === "custom") return {
		width: Math.max(200, Math.min(4096, Math.round(settings.customWidth || 1080))),
		height: Math.max(200, Math.min(4096, Math.round(settings.customHeight || 1920)))
	};
	const scale = settings.preset === "high" ? 3 : 2;
	return {
		width: Math.round(baseW * scale),
		height: Math.round(baseH * scale)
	};
}
function drawRoundedRectPath(ctx, x, y, w, h, radius) {
	const r = Math.max(0, Math.min(radius, w / 2, h / 2));
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}
function traceBarrelPath(ctx, x, y, w, h, distortionPercent) {
	const d = Math.max(0, Math.min(100, distortionPercent)) / 100;
	const insetX = .055 * d * w;
	const insetY = .042 * d * h;
	const topCtrlY = -.024 * d * h;
	const bottomCtrlY = (1 + .024 * d) * h;
	const leftCtrlX = -.028 * d * w;
	const rightCtrlX = (1 + .028 * d) * w;
	ctx.beginPath();
	ctx.moveTo(x + insetX, y + insetY);
	ctx.quadraticCurveTo(x + w * .5, y + topCtrlY, x + w - insetX, y + insetY);
	ctx.quadraticCurveTo(x + rightCtrlX, y + h * .5, x + w - insetX, y + h - insetY);
	ctx.quadraticCurveTo(x + w * .5, y + bottomCtrlY, x + insetX, y + h - insetY);
	ctx.quadraticCurveTo(x + leftCtrlX, y + h * .5, x + insetX, y + insetY);
	ctx.closePath();
}
function wrapTextLines(ctx, text, maxWidth) {
	const safeMax = Math.max(24, maxWidth);
	const rawLines = text.split("\n");
	const wrapped = [];
	for (const rawLine of rawLines) {
		if (!rawLine.trim()) {
			wrapped.push("");
			continue;
		}
		const words = rawLine.split(/\s+/);
		let current = "";
		for (const word of words) {
			const candidate = current ? `${current} ${word}` : word;
			if (ctx.measureText(candidate).width <= safeMax) current = candidate;
			else {
				if (current) wrapped.push(current);
				if (ctx.measureText(word).width <= safeMax) current = word;
				else {
					let chunk = "";
					for (const ch of Array.from(word)) {
						const nextChunk = chunk + ch;
						if (chunk && ctx.measureText(nextChunk).width > safeMax) {
							wrapped.push(chunk);
							chunk = ch;
						} else chunk = nextChunk;
					}
					current = chunk;
				}
			}
		}
		if (current) wrapped.push(current);
	}
	return wrapped;
}
function fillScreenBackground(ctx, x, y, w, h, bg) {
	const c1 = bg.color1 || "#FFC91C";
	const c2 = bg.color2 || "#FF9500";
	const c3 = bg.color3 || "#E46A00";
	const angleDeg = Number.isFinite(bg.angle) ? bg.angle : 180;
	if (bg.mode === "solid") {
		ctx.fillStyle = c2 || c1;
		ctx.fillRect(x, y, w, h);
		return;
	}
	if (bg.mode === "gradient2" || bg.mode === "gradient3") {
		const rad = (angleDeg - 90) * Math.PI / 180;
		const cx = x + w / 2;
		const cy = y + h / 2;
		const halfLen = (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h) / 2;
		const grad = ctx.createLinearGradient(cx - Math.cos(rad) * halfLen, cy - Math.sin(rad) * halfLen, cx + Math.cos(rad) * halfLen, cy + Math.sin(rad) * halfLen);
		if (bg.mode === "gradient2") {
			grad.addColorStop(0, c1);
			grad.addColorStop(1, c2);
		} else {
			grad.addColorStop(0, c1);
			grad.addColorStop(.52, c2);
			grad.addColorStop(1, c3);
		}
		ctx.fillStyle = grad;
		ctx.fillRect(x, y, w, h);
		return;
	}
	const cx = x + w / 2;
	const cy = y + h / 2;
	const radius = Math.max(w, h) * .62;
	const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
	grad.addColorStop(0, c1);
	grad.addColorStop(.58, c2);
	grad.addColorStop(1, c3);
	ctx.fillStyle = grad;
	ctx.fillRect(x, y, w, h);
}
function drawPixelAntenna(ctx, x, y, bars, color, s) {
	const safeBars = Math.max(0, Math.min(4, Math.round(bars)));
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(s, s);
	ctx.fillStyle = color;
	ctx.fillRect(2, 2, 14, 3);
	ctx.fillRect(2, 5, 3, 3);
	ctx.fillRect(13, 5, 3, 3);
	ctx.fillRect(5, 8, 3, 3);
	ctx.fillRect(10, 8, 3, 3);
	ctx.fillRect(7.5, 10, 3, 14);
	for (const bar of [
		{
			bx: 14,
			by: 18,
			bh: 6,
			level: 1
		},
		{
			bx: 20,
			by: 13,
			bh: 11,
			level: 2
		},
		{
			bx: 26,
			by: 8,
			bh: 16,
			level: 3
		},
		{
			bx: 32,
			by: 2,
			bh: 22,
			level: 4
		}
	]) {
		ctx.globalAlpha = safeBars >= bar.level ? 1 : .2;
		ctx.fillRect(bar.bx, bar.by, 3.5, bar.bh);
	}
	ctx.restore();
}
function drawPixelEnvelope(ctx, x, y, color, s) {
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(s, s);
	ctx.strokeStyle = color;
	ctx.lineWidth = 2.5;
	ctx.strokeRect(1, 2, 26, 18);
	ctx.lineWidth = 2.4;
	ctx.beginPath();
	ctx.moveTo(2.5, 3.5);
	ctx.lineTo(14, 12.5);
	ctx.lineTo(25.5, 3.5);
	ctx.stroke();
	ctx.lineWidth = 1.9;
	ctx.beginPath();
	ctx.moveTo(2.5, 18.5);
	ctx.lineTo(10.5, 10.5);
	ctx.moveTo(25.5, 18.5);
	ctx.lineTo(17.5, 10.5);
	ctx.stroke();
	ctx.restore();
}
function drawPixelBattery(ctx, x, y, percent, color, s) {
	const bars = getBatteryBars(percent);
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(s, s);
	ctx.fillStyle = color;
	ctx.fillRect(1, 6, 3, 7);
	ctx.strokeStyle = color;
	ctx.lineWidth = 2.2;
	ctx.strokeRect(4, 2, 26, 15);
	for (const seg of [
		{
			sx: 7,
			level: 4
		},
		{
			sx: 12.5,
			level: 3
		},
		{
			sx: 18,
			level: 2
		},
		{
			sx: 23.5,
			level: 1
		}
	]) {
		ctx.globalAlpha = bars >= seg.level ? 1 : .18;
		ctx.fillRect(seg.sx, 5, 4, 9);
	}
	ctx.restore();
}
function drawUploadedImageOnCanvas(ctx, imgEl, imgCfg, centerX, centerY, maxWidth, maxHeight) {
	ctx.save();
	ctx.globalAlpha = Math.max(.05, Math.min(1, imgCfg.opacity));
	if (imgCfg.blendMode === "multiply" || imgCfg.blendMode === "retro-mono") ctx.globalCompositeOperation = "multiply";
	ctx.translate(centerX + imgCfg.offsetX, centerY + imgCfg.offsetY);
	ctx.rotate(imgCfg.rotation * Math.PI / 180);
	const natW = imgEl.naturalWidth || imgEl.width || 1;
	const natH = imgEl.naturalHeight || imgEl.height || 1;
	const fit = Math.min(imgCfg.size / natW, maxWidth / natW, maxHeight / natH);
	const drawW = Math.max(1, natW * fit);
	const drawH = Math.max(1, natH * fit);
	try {
		if (imgCfg.blendMode === "retro-mono") ctx.filter = "grayscale(1) contrast(1.45) brightness(0.95)";
	} catch {}
	ctx.drawImage(imgEl, -drawW / 2, -drawH / 2, drawW, drawH);
	ctx.restore();
}
/**
* Pure HTML5 Canvas fallback renderer for the Retro Nokia LCD screen.
* Guarantees crisp downloadable PNG/JPG output on mobile Chrome, iOS Safari,
* iframes, and Capacitor Android WebView even when html-to-image fails due
* to cross-origin Google Fonts CSS or SVG foreignObject limitations.
*/
async function renderRetroDesignToCanvas(design, settings, targetDims) {
	const showFrame = settings.scope === "framed" && design.effects.blackBackdrop;
	const framePad = showFrame ? 32 : 0;
	const screenW = Math.max(100, design.effects.screenWidth);
	const screenH = Math.max(100, design.effects.screenHeight);
	const intrinsicW = screenW + framePad * 2;
	const intrinsicH = screenH + framePad * 2;
	const isExactCanvasPreset = settings.preset === "wallpaper" || settings.preset === "custom";
	const renderScale = Math.min(4, Math.max(2, isExactCanvasPreset ? 3 : Math.max(targetDims.width / intrinsicW, targetDims.height / intrinsicH)));
	const unitCanvas = document.createElement("canvas");
	unitCanvas.width = Math.round(intrinsicW * renderScale);
	unitCanvas.height = Math.round(intrinsicH * renderScale);
	const ctx = unitCanvas.getContext("2d");
	if (!ctx) throw new Error("Unable to initialize canvas renderer.");
	ctx.save();
	ctx.scale(renderScale, renderScale);
	const backdropColor = design.effects.backdropColor || "#000000";
	if (showFrame) {
		drawRoundedRectPath(ctx, 0, 0, intrinsicW, intrinsicH, 18);
		ctx.fillStyle = backdropColor;
		ctx.fill();
	}
	const effectsActive = design.effects.visible;
	const glowColor = design.background.color2 || design.background.color1 || "#FF9500";
	const screenX = framePad;
	const screenY = framePad;
	const useClip = effectsActive && design.effects.vintageDistortion > 2;
	if (effectsActive && design.effects.screenGlow > 0) {
		ctx.save();
		ctx.shadowColor = `${glowColor}AA`;
		ctx.shadowBlur = Math.round(design.effects.screenGlow * .65);
		ctx.fillStyle = glowColor;
		if (useClip) traceBarrelPath(ctx, screenX, screenY, screenW, screenH, design.effects.vintageDistortion);
		else drawRoundedRectPath(ctx, screenX, screenY, screenW, screenH, design.effects.borderRadius);
		ctx.fill();
		ctx.restore();
	}
	ctx.save();
	if (useClip) traceBarrelPath(ctx, screenX, screenY, screenW, screenH, design.effects.vintageDistortion);
	else drawRoundedRectPath(ctx, screenX, screenY, screenW, screenH, design.effects.borderRadius);
	ctx.clip();
	ctx.save();
	try {
		ctx.filter = `brightness(${effectsActive ? design.background.brightness / 100 * (design.effects.brightness / 100) : design.background.brightness / 100}) contrast(${effectsActive ? design.effects.contrast / 100 : 1})`;
	} catch {}
	fillScreenBackground(ctx, screenX, screenY, screenW, screenH, design.background);
	ctx.restore();
	if (effectsActive && design.effects.screenTexture > 0) {
		const tex = design.effects.screenTexture / 100;
		const vig = ctx.createRadialGradient(screenX + screenW / 2, screenY + screenH / 2, screenW * .12, screenX + screenW / 2, screenY + screenH / 2, Math.max(screenW, screenH) * .68);
		vig.addColorStop(0, `rgba(255,255,255,${tex * .14})`);
		vig.addColorStop(.58, "rgba(0,0,0,0)");
		vig.addColorStop(1, `rgba(0,0,0,${tex * .36})`);
		ctx.fillStyle = vig;
		ctx.fillRect(screenX, screenY, screenW, screenH);
	}
	if (effectsActive && design.effects.pixelGrid > 0) {
		ctx.save();
		ctx.fillStyle = `rgba(0,0,0,${design.effects.pixelGrid / 100 * .24})`;
		for (let gx = screenX; gx < screenX + screenW; gx += 3) ctx.fillRect(gx, screenY, 1, screenH);
		for (let gy = screenY; gy < screenY + screenH; gy += 3) ctx.fillRect(screenX, gy, screenW, 1);
		ctx.restore();
	}
	if (effectsActive && design.effects.scanlines > 0) {
		ctx.save();
		ctx.fillStyle = `rgba(0,0,0,${design.effects.scanlines / 100 * .28})`;
		for (let sy = screenY; sy < screenY + screenH; sy += 3) ctx.fillRect(screenX, sy, screenW, 1);
		ctx.restore();
	}
	let uploadedImgEl = null;
	if (design.image && design.image.visible && design.image.dataUrl) try {
		uploadedImgEl = await loadImageElement(design.image.dataUrl);
	} catch {
		uploadedImgEl = null;
	}
	const pad = design.effects.padding;
	const innerX = screenX + pad;
	const innerY = screenY + pad;
	const innerW = Math.max(80, screenW - pad * 2);
	const innerH = Math.max(80, screenH - pad * 2);
	if (uploadedImgEl && design.image?.placement === "custom") drawUploadedImageOnCanvas(ctx, uploadedImgEl, design.image, screenX + screenW / 2, screenY + screenH / 2, screenW * .9, screenH * .85);
	const shadowAlpha = effectsActive && design.effects.textShadow > 0 ? Math.min(.45, .14 + design.effects.textShadow * .05) : 0;
	const applyTextShadow = () => {
		if (shadowAlpha > 0) {
			ctx.shadowColor = `rgba(0,0,0,${shadowAlpha})`;
			ctx.shadowOffsetX = design.effects.textShadow * .6;
			ctx.shadowOffsetY = design.effects.textShadow * .8;
			ctx.shadowBlur = 0;
		} else {
			ctx.shadowColor = "transparent";
			ctx.shadowOffsetX = 0;
			ctx.shadowOffsetY = 0;
			ctx.shadowBlur = 0;
		}
	};
	const statusHeight = 28 * (design.statusBar.scale || 1);
	if (design.statusBar.visible) {
		const iconColor = design.statusBar.iconColor || "#0B0702";
		const sbScale = design.statusBar.scale || 1;
		let leftCursor = innerX;
		if (design.statusBar.showSignal) {
			drawPixelAntenna(ctx, leftCursor, innerY, design.statusBar.signalStrength, iconColor, sbScale);
			leftCursor += 46 * sbScale;
		}
		if (design.statusBar.showNetwork && design.statusBar.networkLabel) {
			ctx.save();
			ctx.fillStyle = iconColor;
			ctx.font = `700 ${Math.round(13 * sbScale)}px 'Silkscreen', 'VT323', monospace`;
			ctx.textBaseline = "middle";
			ctx.textAlign = "left";
			ctx.fillText(design.statusBar.networkLabel, leftCursor, innerY + 13 * sbScale);
			leftCursor += ctx.measureText(design.statusBar.networkLabel).width + 10 * sbScale;
			ctx.restore();
		}
		if (design.statusBar.showMessage) {
			drawPixelEnvelope(ctx, leftCursor, innerY + 2 * sbScale, iconColor, sbScale);
			leftCursor += 36 * sbScale;
		}
		if (uploadedImgEl && design.image?.placement === "statusbar") drawUploadedImageOnCanvas(ctx, uploadedImgEl, design.image, leftCursor + 20, innerY + 13 * sbScale, 64, 28);
		let rightCursor = innerX + innerW;
		if (design.statusBar.showBattery) {
			rightCursor -= 32 * sbScale;
			drawPixelBattery(ctx, rightCursor, innerY + 3.5 * sbScale, design.statusBar.batteryPercent, iconColor, sbScale);
			rightCursor -= 8 * sbScale;
		}
		if (design.statusBar.showBatteryPercent) {
			const pctText = `${Math.round(design.statusBar.batteryPercent)}%`;
			ctx.save();
			ctx.fillStyle = iconColor;
			ctx.font = `700 ${Math.round(11 * sbScale)}px 'Silkscreen', 'VT323', monospace`;
			ctx.textBaseline = "middle";
			ctx.textAlign = "right";
			ctx.fillText(pctText, rightCursor, innerY + 13 * sbScale);
			rightCursor -= ctx.measureText(pctText).width + 8 * sbScale;
			ctx.restore();
		}
		if (design.statusBar.showClock) {
			const now = /* @__PURE__ */ new Date();
			const clockText = formatRetroClock(design.statusBar.useLiveClock ? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` : design.statusBar.clockValue, design.statusBar.clockFormat);
			const clockSize = design.statusBar.clockFormat === "12h" ? 14 : 18;
			ctx.save();
			applyTextShadow();
			ctx.fillStyle = iconColor;
			ctx.font = `700 ${Math.round(clockSize * sbScale)}px 'Silkscreen', 'VT323', monospace`;
			ctx.textBaseline = "middle";
			ctx.textAlign = "right";
			ctx.fillText(clockText, rightCursor, innerY + 13 * sbScale);
			ctx.restore();
		}
	}
	const footerHeight = 34;
	const centerTop = innerY + statusHeight + 10;
	const centerBottom = innerY + innerH - footerHeight - 6;
	const centerAreaH = Math.max(40, centerBottom - centerTop);
	const centerMidY = centerTop + centerAreaH / 2;
	if (uploadedImgEl && design.image?.placement === "center") {
		const imgYOffset = design.text.visible ? -centerAreaH * .24 : 0;
		drawUploadedImageOnCanvas(ctx, uploadedImgEl, design.image, screenX + screenW / 2, centerMidY + imgYOffset, innerW * .85, centerAreaH * .55);
	}
	if (design.text.visible && design.text.content) {
		const fontFamily = getRetroFontFamily(design.text.fontId);
		const fontWeight = design.text.bold ? 700 : 400;
		const fontSize = Math.max(10, design.text.fontSize);
		const lineHeightPx = fontSize * (design.text.lineHeight || 1.55);
		ctx.save();
		applyTextShadow();
		ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
		ctx.fillStyle = design.text.color || "#0B0702";
		ctx.textBaseline = "middle";
		ctx.textAlign = design.text.align;
		const lines = wrapTextLines(ctx, design.text.content, innerW);
		const startY = centerMidY - lines.length * lineHeightPx / 2 + lineHeightPx / 2 + design.text.offsetY + (uploadedImgEl && design.image?.placement === "center" ? 32 : 0);
		const textX = design.text.align === "left" ? innerX + design.text.offsetX : design.text.align === "right" ? innerX + innerW + design.text.offsetX : screenX + screenW / 2 + design.text.offsetX;
		lines.forEach((line, idx) => {
			const ly = startY + idx * lineHeightPx;
			ctx.fillText(line, textX, ly);
			if (design.text.pixelEffect) {
				ctx.save();
				ctx.globalAlpha = .55;
				ctx.fillText(line, textX + .4, ly);
				ctx.restore();
			}
		});
		ctx.restore();
	}
	if (design.footer.visible) {
		const baseLineY = innerY + innerH - 4;
		if (design.footer.showSoftkeys) {
			ctx.save();
			applyTextShadow();
			ctx.fillStyle = design.statusBar.iconColor || "#0B0702";
			ctx.font = "700 18px 'Silkscreen', 'Pixelify Sans', 'Noto Sans Bengali', monospace";
			ctx.textBaseline = "alphabetic";
			ctx.textAlign = "left";
			ctx.fillText(design.footer.menuLabel || "Menu", innerX, baseLineY);
			ctx.textAlign = "right";
			ctx.fillText(design.footer.backLabel || "Back", innerX + innerW, baseLineY);
			ctx.restore();
		}
		if (uploadedImgEl && design.image?.placement === "signature") drawUploadedImageOnCanvas(ctx, uploadedImgEl, design.image, screenX + screenW / 2, baseLineY - design.footer.signatureSize - 18, 110, 42);
		if (design.footer.signatureVisible && design.footer.signature) {
			ctx.save();
			applyTextShadow();
			const sigFont = getRetroFontFamily(design.footer.signatureFontId);
			ctx.fillStyle = design.footer.signatureColor || "#0B0702";
			ctx.font = `700 ${Math.max(10, design.footer.signatureSize)}px ${sigFont}`;
			ctx.textBaseline = "alphabetic";
			ctx.textAlign = "center";
			ctx.fillText(design.footer.signature, screenX + screenW / 2 + design.footer.signatureOffsetX, baseLineY + design.footer.signatureOffsetY);
			ctx.restore();
		}
	}
	ctx.restore();
	ctx.restore();
	const outCanvas = document.createElement("canvas");
	outCanvas.width = targetDims.width;
	outCanvas.height = targetDims.height;
	const outCtx = outCanvas.getContext("2d");
	if (!outCtx) return unitCanvas;
	if (settings.format === "jpeg" || settings.scope === "framed") {
		outCtx.fillStyle = backdropColor;
		outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
	} else outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);
	const paddingFactor = settings.preset === "wallpaper" || settings.preset === "custom" ? settings.scope === "framed" ? .92 : .96 : 1;
	const fitScale = Math.min(outCanvas.width * paddingFactor / unitCanvas.width, outCanvas.height * paddingFactor / unitCanvas.height);
	const drawW = Math.round(unitCanvas.width * fitScale);
	const drawH = Math.round(unitCanvas.height * fitScale);
	const drawX = Math.round((outCanvas.width - drawW) / 2);
	const drawY = Math.round((outCanvas.height - drawH) / 2);
	outCtx.imageSmoothingEnabled = true;
	outCtx.imageSmoothingQuality = "high";
	outCtx.drawImage(unitCanvas, drawX, drawY, drawW, drawH);
	return outCanvas;
}
async function compositeImageToTarget(rawPngUrl, targetDims, backdropColor, settings) {
	const img = await loadImageElement(rawPngUrl);
	if (!img.width || !img.height) throw new Error("Rendered image has zero dimensions.");
	const canvas = document.createElement("canvas");
	canvas.width = targetDims.width;
	canvas.height = targetDims.height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Unable to initialize export canvas.");
	if (settings.format === "jpeg" || settings.scope === "framed") {
		ctx.fillStyle = backdropColor || "#000000";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
	} else ctx.clearRect(0, 0, canvas.width, canvas.height);
	const paddingFactor = settings.preset === "wallpaper" || settings.preset === "custom" ? settings.scope === "framed" ? .92 : .96 : 1;
	const fitScale = Math.min(canvas.width * paddingFactor / img.width, canvas.height * paddingFactor / img.height);
	const drawW = Math.round(img.width * fitScale);
	const drawH = Math.round(img.height * fitScale);
	const drawX = Math.round((canvas.width - drawW) / 2);
	const drawY = Math.round((canvas.height - drawH) / 2);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(img, drawX, drawY, drawW, drawH);
	return canvas;
}
/**
* Exports the Retro SMS design as a downloadable PNG/JPG Blob + preview URL.
* Strategy:
* 1. Try html-to-image DOM capture (full fidelity with Google Fonts + CSS filters).
* 2. Retry html-to-image with `skipFonts: true` if cross-origin CSS rules throw.
* 3. Fall back to pure HTML5 `<canvas>` renderer so downloads ALWAYS work on Android
*    WebView, mobile Chrome, iOS Safari, and sandboxed iframes.
*/
async function exportRetroSmsImage(params) {
	const { targetNode, design, designName, backdropColor, settings } = params;
	await waitForFontsWithTimeout(1500);
	const naturalW = targetNode ? Math.max(1, targetNode.offsetWidth || Math.round(targetNode.getBoundingClientRect().width)) : Math.max(100, design.effects.screenWidth + (settings.scope === "framed" && design.effects.blackBackdrop ? 64 : 0));
	const naturalH = targetNode ? Math.max(1, targetNode.offsetHeight || Math.round(targetNode.getBoundingClientRect().height)) : Math.max(100, design.effects.screenHeight + (settings.scope === "framed" && design.effects.blackBackdrop ? 64 : 0));
	const targetDims = getExportDimensions(settings, design.effects.screenWidth, design.effects.screenHeight, design.effects.blackBackdrop);
	const renderRatio = Math.min(4, Math.max(2, Math.ceil(Math.max(targetDims.width / naturalW, targetDims.height / naturalH))));
	const mimeType = getExportMimeType(settings.format);
	const quality = Math.max(.5, Math.min(1, settings.jpgQuality));
	const ext = settings.format === "jpeg" ? "jpg" : "png";
	const filename = `${slugifyFileName(designName)}-${targetDims.width}x${targetDims.height}.${ext}`;
	const captureOptions = {
		cacheBust: true,
		pixelRatio: renderRatio,
		backgroundColor: settings.scope === "framed" || settings.format === "jpeg" ? backdropColor || "#000000" : void 0
	};
	let blob = null;
	let method = "dom";
	if (targetNode) {
		let rawUrl = null;
		try {
			rawUrl = settings.preset !== "wallpaper" && settings.preset !== "custom" && settings.format === "jpeg" ? await toJpeg(targetNode, {
				...captureOptions,
				quality
			}) : await toPng(targetNode, captureOptions);
		} catch {
			try {
				const safeFilter = (node) => {
					if (node instanceof HTMLLinkElement && node.rel === "stylesheet") return false;
					return true;
				};
				rawUrl = await toPng(targetNode, {
					...captureOptions,
					skipFonts: true,
					filter: safeFilter
				});
			} catch {
				rawUrl = null;
			}
		}
		if (rawUrl && rawUrl.length > 500) try {
			if (settings.preset === "standard" || settings.preset === "high") {
				if (settings.format === "jpeg" && rawUrl.startsWith("data:image/jpeg")) blob = dataUrlToBlob(rawUrl);
				else if (settings.format === "png" && rawUrl.startsWith("data:image/png")) blob = dataUrlToBlob(rawUrl);
				else blob = await canvasToBlob(await compositeImageToTarget(rawUrl, targetDims, backdropColor, settings), mimeType, quality);
			} else blob = await canvasToBlob(await compositeImageToTarget(rawUrl, targetDims, backdropColor, settings), mimeType, quality);
			if (blob && blob.size < 1024) blob = null;
		} catch {
			blob = null;
		}
	}
	if (!blob) {
		method = "canvas";
		blob = await canvasToBlob(await renderRetroDesignToCanvas(design, settings, targetDims), mimeType, quality);
	}
	if (!blob || blob.size === 0) throw new Error("Could not generate image file on this device.");
	const previewUrl = URL.createObjectURL(blob);
	const autoDownloaded = isCapacitorNative() ? false : triggerBlobDownload(blob, filename);
	return {
		width: targetDims.width,
		height: targetDims.height,
		filename,
		mimeType,
		blob,
		previewUrl,
		byteSize: blob.size,
		method,
		autoDownloaded
	};
}
// src/components/RetroSms/ExportPanel.tsx
var PRESETS = [
	{
		id: "standard",
		label: "Standard 2x",
		hint: "Fast crisp PNG/JPG"
	},
	{
		id: "high",
		label: "High-Res 3x",
		hint: "Ultra-sharp details"
	},
	{
		id: "wallpaper",
		label: "1080×1920",
		hint: "Portrait phone wallpaper"
	},
	{
		id: "custom",
		label: "Custom Size",
		hint: "Set exact width × height"
	}
];
var ExportPanel = ({ design, exportSettings, onExportSettingsChange, onExport, exporting, exportMessage, exportError, savedDesigns, onSaveDesign, onLoadDesign, onDeleteDesign }) => {
	const [saveName, setSaveName] = (0, import_react.useState)("");
	const dims = getExportDimensions(exportSettings, design.effects.screenWidth, design.effects.screenHeight, design.effects.blackBackdrop);
	const handleSaveSubmit = (e) => {
		e.preventDefault();
		onSaveDesign(saveName.trim() || design.name || "Untitled Retro SMS");
		setSaveName("");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-baseline justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-semibold text-white",
							children: "Export Wallpaper"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono text-[11px] tabular-nums text-neutral-400",
							children: [
								dims.width,
								" × ",
								dims.height,
								"px"
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10",
						children: ["png", "jpeg"].map((fmt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onExportSettingsChange({ format: fmt }),
							className: `py-2 rounded-md text-xs font-mono uppercase transition-colors min-h-[38px] ${exportSettings.format === fmt ? "bg-[#FF9900] text-black font-semibold" : "text-neutral-300 hover:bg-white/5"}`,
							children: fmt === "jpeg" ? "JPG" : "PNG"
						}, fmt))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10",
						children: [{
							id: "framed",
							label: "Full Framed"
						}, {
							id: "screen",
							label: "Screen Only"
						}].map((sc) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onExportSettingsChange({ scope: sc.id }),
							className: `py-2 rounded-md text-xs font-medium transition-colors min-h-[38px] whitespace-nowrap ${exportSettings.scope === sc.id ? "bg-white/15 text-white" : "text-neutral-400 hover:text-white"}`,
							children: sc.label
						}, sc.id))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 gap-2",
						children: PRESETS.map((p) => {
							const active = exportSettings.preset === p.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => onExportSettingsChange({ preset: p.id }),
								className: `text-left px-3 py-2 rounded-lg border transition-colors min-h-[48px] ${active ? "border-[#FF9900] bg-[#FF9900]/14 text-white" : "border-white/10 bg-neutral-900/70 text-neutral-300 hover:border-white/25"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-medium tabular-nums truncate",
									children: p.label
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] text-neutral-400 truncate",
									children: p.hint
								})]
							}, p.id);
						})
					}),
					exportSettings.preset === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Width (px)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: 200,
								max: 4096,
								value: exportSettings.customWidth,
								onChange: (e) => onExportSettingsChange({ customWidth: Number(e.target.value) || 1080 }),
								className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Height (px)"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								min: 200,
								max: 4096,
								value: exportSettings.customHeight,
								onChange: (e) => onExportSettingsChange({ customHeight: Number(e.target.value) || 1920 }),
								className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#FF9900]"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						disabled: exporting,
						onClick: () => void onExport(),
						className: "w-full min-h-[46px] rounded-xl bg-[#FF9900] hover:bg-[#FFA726] text-black font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60",
						children: exporting ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "w-4 h-4 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Rendering Image..." })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
							"Download ",
							exportSettings.format === "jpeg" ? "JPG" : "PNG",
							" (",
							dims.width,
							"×",
							dims.height,
							")"
						] })] })
					}),
					exportMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 flex items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "truncate",
							children: exportMessage
						})]
					}),
					exportError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2",
						children: exportError
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-4 border-t border-white/10 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-baseline justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-semibold text-white",
							children: "Saved Designs"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-[11px] text-neutral-500 tabular-nums",
							children: [savedDesigns.length, " saved"]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSaveSubmit,
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: saveName,
							onChange: (e) => setSaveName(e.target.value),
							placeholder: design.name || "Design name...",
							className: "flex-1 min-w-0 rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9900]"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "submit",
							className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-white/10 text-xs font-medium text-white shrink-0 min-h-[38px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "w-3.5 h-3.5 text-[#FF9900]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save" })]
						})]
					}),
					savedDesigns.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-neutral-500 py-3 text-center",
						children: "No saved snapshots yet. Your current draft autosaves locally."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-1.5 max-h-56 overflow-y-auto pr-0.5",
						children: savedDesigns.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-neutral-900/70 border border-white/10",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs font-medium text-neutral-100 truncate",
									children: item.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[10px] text-neutral-500 tabular-nums",
									children: [
										new Date(item.savedAt).toLocaleDateString([], {
											month: "short",
											day: "numeric"
										}),
										" · ",
										item.design.effects.screenWidth,
										"×",
										item.design.effects.screenHeight
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1 shrink-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": `Load ${item.name}`,
									onClick: () => onLoadDesign(item),
									className: "min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md text-amber-300 hover:bg-white/10",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FolderOpen, { className: "w-3.5 h-3.5" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": `Delete ${item.name}`,
									onClick: () => onDeleteDesign(item.id),
									className: "min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md text-rose-300 hover:bg-rose-500/15",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
								})]
							})]
						}, item.id))
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-3 border-t border-white/10 text-[11px] text-neutral-500 space-y-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-neutral-300 font-medium",
					children: "FAIZA Retro SMS Studio"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "tabular-nums",
					children: [
						"Screen ",
						design.effects.screenWidth,
						"×",
						design.effects.screenHeight,
						"px · Curve",
						" ",
						design.effects.vintageDistortion,
						"% · Developed by Faisal Ahmed"
					]
				})]
			})
		]
	});
};
// src/components/RetroSms/GradientEditor.tsx
var MODES = [
	{
		id: "solid",
		label: "Solid"
	},
	{
		id: "gradient2",
		label: "2-Color"
	},
	{
		id: "gradient3",
		label: "3-Color"
	},
	{
		id: "radial",
		label: "Radial"
	}
];
var ColorField = ({ label, value, onChange }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
	className: "space-y-1.5 block",
	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "text-[11px] text-neutral-400 block",
		children: label
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
			type: "color",
			value: /^#[0-9a-f]{6}$/i.test(value) ? value : "#FF9500",
			onChange: (e) => onChange(e.target.value),
			"aria-label": `${label} color picker`,
			className: "w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
			type: "text",
			value,
			onChange: (e) => onChange(e.target.value),
			"aria-label": `${label} hex value`,
			placeholder: "#FF9500",
			className: "w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
		})]
	})]
});
var GradientEditor = ({ background, onChange, onSelectTheme }) => {
	const previewCss = buildScreenBackgroundCss(background);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-xs font-medium text-neutral-300 block",
					children: "Live Screen Fill"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "h-11 rounded-lg border border-white/15",
					style: {
						background: previewCss,
						filter: `brightness(${background.brightness / 100})`
					}
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-xs font-medium text-neutral-300 block",
					children: "Fill Mode"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-4 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10",
					children: MODES.map((m) => {
						const active = background.mode === m.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onChange({ mode: m.id }),
							className: `py-2 text-xs font-medium rounded-md transition-colors min-h-[36px] whitespace-nowrap ${active ? "bg-[#FF9900] text-black" : "text-neutral-300 hover:bg-white/5"}`,
							children: m.label
						}, m.id);
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid grid-cols-1 gap-2.5",
				children: background.mode === "solid" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ColorField, {
					label: "Screen Color",
					value: background.color2,
					onChange: (color2) => onChange({
						color2,
						themeId: "custom"
					})
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ColorField, {
						label: background.mode === "radial" ? "Center Glow" : "Start Color",
						value: background.color1,
						onChange: (color1) => onChange({
							color1,
							themeId: "custom"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ColorField, {
						label: background.mode === "radial" ? "Mid Tone" : background.mode === "gradient2" ? "End Color" : "Middle Color",
						value: background.color2,
						onChange: (color2) => onChange({
							color2,
							themeId: "custom"
						})
					}),
					(background.mode === "gradient3" || background.mode === "radial") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ColorField, {
						label: background.mode === "radial" ? "Outer Edge" : "End Color",
						value: background.color3,
						onChange: (color3) => onChange({
							color3,
							themeId: "custom"
						})
					})
				] })
			}),
			(background.mode === "gradient2" || background.mode === "gradient3") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "space-y-1.5 block",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-neutral-300",
						children: "Gradient Angle"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "font-mono tabular-nums text-neutral-400",
						children: [background.angle, "°"]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "range",
					min: 0,
					max: 360,
					value: background.angle,
					onChange: (e) => onChange({ angle: Number(e.target.value) }),
					className: "w-full accent-[#FF9900]"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "space-y-1.5 block",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-neutral-300",
						children: "Backlight Brightness"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "font-mono tabular-nums text-neutral-400",
						children: [background.brightness, "%"]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "range",
					min: 50,
					max: 145,
					value: background.brightness,
					onChange: (e) => onChange({ brightness: Number(e.target.value) }),
					className: "w-full accent-[#FF9900]"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2 pt-2 border-t border-white/10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-xs font-medium text-neutral-300 block",
					children: "Color Themes"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-2 gap-2",
					children: RETRO_THEME_PRESETS.map((theme) => {
						const active = background.themeId === theme.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => onSelectTheme(theme.id),
							className: `text-left rounded-lg border p-2 transition-colors min-h-[56px] ${active ? "border-[#FF9900] bg-[#FF9900]/12" : "border-white/10 bg-neutral-900/60 hover:border-white/25"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "h-5 rounded mb-1.5 border border-black/30",
								style: { background: buildScreenBackgroundCss({
									...theme.background,
									themeId: theme.id
								}) }
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] font-medium text-neutral-200 truncate",
								children: theme.name
							})]
						}, theme.id);
					})
				})]
			})
		]
	});
};
// src/components/RetroSms/ImageUploadPanel.tsx
var ALLOWED_TYPES = /* @__PURE__ */ new Set([
	"image/png",
	"image/jpeg",
	"image/webp"
]);
var MAX_FILE_BYTES = 4194304;
var PLACEMENTS = [
	{
		id: "center",
		label: "Center"
	},
	{
		id: "signature",
		label: "Signature"
	},
	{
		id: "statusbar",
		label: "Status Bar"
	},
	{
		id: "custom",
		label: "Custom"
	}
];
var BLENDS = [
	{
		id: "retro-mono",
		label: "Retro Mono",
		hint: "Matches LCD ink"
	},
	{
		id: "multiply",
		label: "Multiply",
		hint: "Blends into glow"
	},
	{
		id: "normal",
		label: "Original",
		hint: "Keep full color"
	}
];
var ImageUploadPanel = ({ image, onChange }) => {
	const inputRef = (0, import_react.useRef)(null);
	const [error, setError] = (0, import_react.useState)(null);
	const [dragging, setDragging] = (0, import_react.useState)(false);
	const handleFile = (file) => {
		if (!file) return;
		setError(null);
		if (!ALLOWED_TYPES.has(file.type)) {
			setError("Please upload a PNG, JPG, or WEBP image.");
			return;
		}
		if (file.size > MAX_FILE_BYTES) {
			setError("Image is too large. Keep it under 4 MB for fast export.");
			return;
		}
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result !== "string") {
				setError("Unable to read image file.");
				return;
			}
			onChange({
				dataUrl: reader.result,
				name: file.name.slice(0, 64),
				placement: image?.placement || "center",
				size: image?.size || 96,
				offsetX: 0,
				offsetY: 0,
				rotation: 0,
				opacity: image?.opacity ?? .92,
				blendMode: image?.blendMode || "retro-mono",
				visible: true
			});
		};
		reader.onerror = () => setError("Failed to load selected image.");
		reader.readAsDataURL(file);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				ref: inputRef,
				type: "file",
				accept: "image/png,image/jpeg,image/webp",
				className: "hidden",
				onChange: (e) => {
					handleFile(e.target.files?.[0]);
					e.target.value = "";
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				onClick: () => inputRef.current?.click(),
				onDragOver: (e) => {
					e.preventDefault();
					setDragging(true);
				},
				onDragLeave: () => setDragging(false),
				onDrop: (e) => {
					e.preventDefault();
					setDragging(false);
					handleFile(e.dataTransfer.files?.[0]);
				},
				className: `w-full rounded-xl border border-dashed px-4 py-6 text-center transition-colors flex flex-col items-center gap-2 ${dragging ? "border-[#FF9900] bg-[#FF9900]/12" : "border-white/20 bg-neutral-900/60 hover:border-[#FF9900]/60"}`,
				children: [
					image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-5 h-5 text-[#FF9900]" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { className: "w-6 h-6 text-[#FF9900]" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-xs font-medium text-white",
						children: image ? "Replace Image" : "Upload PNG, JPG, or WEBP"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] text-neutral-400",
						children: "Supports transparent stickers & icons · Max 4 MB"
					})
				]
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2",
				children: error
			}),
			image && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-4 pt-2 border-t border-white/10",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2 bg-neutral-900 border border-white/10 rounded-lg px-3 py-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5 min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: image.dataUrl,
								alt: image.name,
								className: "w-9 h-9 rounded object-contain bg-neutral-800 shrink-0"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs text-neutral-200 truncate",
								children: image.name
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-1 shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": image.visible ? "Hide image" : "Show image",
								onClick: () => onChange({
									...image,
									visible: !image.visible
								}),
								className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-neutral-300 hover:bg-white/10",
								children: image.visible ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-4 h-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-4 h-4" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": "Remove image",
								onClick: () => onChange(null),
								className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-rose-300 hover:bg-rose-500/15",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-medium text-neutral-300 block",
							children: "Placement Area"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 gap-1.5",
							children: PLACEMENTS.map((p) => {
								const active = image.placement === p.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => onChange({
										...image,
										placement: p.id,
										offsetX: 0,
										offsetY: 0
									}),
									className: `px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${active ? "bg-[#FF9900] text-black border-[#FF9900]" : "bg-neutral-900 border-white/10 text-neutral-300 hover:border-white/25"}`,
									children: p.label
								}, p.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-medium text-neutral-300 block",
							children: "Retro Blending"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-3 gap-1.5",
							children: BLENDS.map((b) => {
								const active = image.blendMode === b.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									title: b.hint,
									onClick: () => onChange({
										...image,
										blendMode: b.id
									}),
									className: `px-2 py-2 rounded-lg text-[11px] font-medium border transition-colors min-h-[40px] ${active ? "bg-[#FF9900]/16 border-[#FF9900] text-white" : "bg-neutral-900 border-white/10 text-neutral-400 hover:text-white"}`,
									children: b.label
								}, b.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-neutral-300",
								children: "Size"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-neutral-400",
								children: [image.size, "px"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "range",
							min: 24,
							max: 240,
							value: image.size,
							onChange: (e) => onChange({
								...image,
								size: Number(e.target.value)
							}),
							className: "w-full accent-[#FF9900]"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Position X"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [image.offsetX, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -150,
								max: 150,
								value: image.offsetX,
								onChange: (e) => onChange({
									...image,
									offsetX: Number(e.target.value)
								}),
								className: "w-full accent-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Position Y"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [image.offsetY, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -180,
								max: 180,
								value: image.offsetY,
								onChange: (e) => onChange({
									...image,
									offsetY: Number(e.target.value)
								}),
								className: "w-full accent-[#FF9900]"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Rotation"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [image.rotation, "°"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -180,
								max: 180,
								value: image.rotation,
								onChange: (e) => onChange({
									...image,
									rotation: Number(e.target.value)
								}),
								className: "w-full accent-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Opacity"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [Math.round(image.opacity * 100), "%"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: .1,
								max: 1,
								step: .05,
								value: image.opacity,
								onChange: (e) => onChange({
									...image,
									opacity: Number(e.target.value)
								}),
								className: "w-full accent-[#FF9900]"
							})]
						})]
					})
				]
			})
		]
	});
};
// src/components/RetroSms/LayerManager.tsx
var LayerManager = ({ design, onToggleLayer, onJumpToTab }) => {
	const layers = [
		{
			id: "statusbar",
			label: "Status Bar",
			detail: `${design.statusBar.clockValue} · ${design.statusBar.batteryPercent}%`,
			visible: design.statusBar.visible,
			icon: Monitor,
			targetTab: "status",
			canToggle: true
		},
		{
			id: "message",
			label: "Main SMS Text",
			detail: `${design.text.content.length} chars · ${design.text.fontSize}px`,
			visible: design.text.visible,
			icon: Type,
			targetTab: "text",
			canToggle: true
		},
		{
			id: "image",
			label: "Uploaded Image",
			detail: design.image ? `${design.image.placement} · ${design.image.size}px` : "None added",
			visible: Boolean(design.image?.visible),
			icon: Image$1,
			targetTab: "image",
			canToggle: Boolean(design.image)
		},
		{
			id: "footer",
			label: "Signature & Softkeys",
			detail: design.footer.signature || "Empty",
			visible: design.footer.visible,
			icon: Layers,
			targetTab: "text",
			canToggle: true
		},
		{
			id: "effects",
			label: "Display Effects",
			detail: `Curve ${design.effects.vintageDistortion}% · Glow ${design.effects.screenGlow}%`,
			visible: design.effects.visible,
			icon: SlidersVertical,
			targetTab: "fx",
			canToggle: true
		},
		{
			id: "background",
			label: "Screen Fill",
			detail: design.background.mode,
			visible: true,
			icon: Palette,
			targetTab: "color",
			canToggle: false
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-2.5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
			className: "text-xs font-semibold text-white",
			children: "Layers"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "divide-y divide-white/10 border border-white/10 rounded-xl overflow-hidden bg-neutral-900/50",
			children: layers.map((layer) => {
				const Icon = layer.icon;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-white/5 transition-colors",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onJumpToTab(layer.targetTab),
						className: "flex items-center gap-2.5 min-w-0 flex-1 text-left",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5 text-[#FF9900] shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs font-medium text-neutral-100 truncate",
								children: layer.label
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[10px] text-neutral-500 truncate tabular-nums",
								children: layer.detail
							})]
						})]
					}), layer.canToggle ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`,
						onClick: () => onToggleLayer(layer.id),
						className: `min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md transition-colors ${layer.visible ? "text-neutral-200 hover:bg-white/10" : "text-neutral-600 hover:text-neutral-300"}`,
						children: layer.visible ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3.5 h-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-3.5 h-3.5" })
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[10px] text-neutral-500 pr-2",
						children: "Base"
					})]
				}, layer.id);
			})
		})]
	});
};
// src/components/RetroSms/PresetGallery.tsx
var PresetGallery = ({ activeName, onSelectTemplate }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-baseline justify-between",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
				className: "text-xs font-semibold text-white",
				children: "Template Library"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "text-[11px] text-neutral-500 tabular-nums",
				children: [RETRO_TEMPLATE_PRESETS.length, " templates"]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "grid grid-cols-2 gap-2.5",
			children: RETRO_TEMPLATE_PRESETS.map((tpl) => {
				const isActive = activeName === (tpl.patch.name || tpl.name);
				const bg = buildScreenBackgroundCss({
					mode: tpl.patch.background?.mode || "radial",
					color1: tpl.patch.background?.color1 || "#FFC91C",
					color2: tpl.patch.background?.color2 || "#FF9500",
					color3: tpl.patch.background?.color3 || "#E46A00",
					angle: tpl.patch.background?.angle ?? 180,
					brightness: tpl.patch.background?.brightness ?? 100,
					themeId: tpl.patch.background?.themeId || "nokia-orange"
				});
				const fg = tpl.patch.text?.color || "#0B0702";
				const sampleLine = (tpl.patch.text?.content || "SMS").split("\n")[0];
				const font = getRetroFontFamily(tpl.patch.text?.fontId || "pixelify");
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onSelectTemplate(tpl),
					className: `group text-left rounded-xl border p-2 transition-colors min-w-0 ${isActive ? "border-[#FF9900] bg-[#FF9900]/12" : "border-white/10 bg-neutral-900/60 hover:border-white/30"}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "h-16 rounded-lg border border-black/40 p-2 flex flex-col justify-between overflow-hidden mb-1.5",
							style: { background: bg },
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-[7px] font-mono leading-none opacity-80",
									style: { color: fg },
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "||||" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tpl.patch.statusBar?.clockValue || "10:34" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[10px] font-bold truncate text-center leading-tight",
									style: {
										color: fg,
										fontFamily: font
									},
									children: sampleLine
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-[7px] leading-none opacity-75",
									style: { color: fg },
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tpl.patch.footer?.menuLabel || "Menu" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tpl.patch.footer?.signature || "" })]
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] font-medium text-neutral-100 truncate",
							children: tpl.name
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[10px] text-neutral-500 truncate",
							children: tpl.category
						})
					]
				}, tpl.id);
			})
		})]
	});
};
// src/components/RetroSms/RetroScreenPreview.tsx
var PixelAntennaSignal = ({ bars, color }) => {
	const safeBars = Math.max(0, Math.min(4, Math.round(bars)));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		width: "38",
		height: "26",
		viewBox: "0 0 38 26",
		fill: "none",
		"aria-label": `Signal strength ${safeBars} of 4`,
		className: "shrink-0",
		style: { shapeRendering: "crispEdges" },
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "2",
				y: "2",
				width: "14",
				height: "3",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "2",
				y: "5",
				width: "3",
				height: "3",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "13",
				y: "5",
				width: "3",
				height: "3",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "5",
				y: "8",
				width: "3",
				height: "3",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "10",
				y: "8",
				width: "3",
				height: "3",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "7.5",
				y: "10",
				width: "3",
				height: "14",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "14",
				y: "18",
				width: "3.5",
				height: "6",
				fill: color,
				opacity: safeBars >= 1 ? 1 : .2
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "20",
				y: "13",
				width: "3.5",
				height: "11",
				fill: color,
				opacity: safeBars >= 2 ? 1 : .2
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "26",
				y: "8",
				width: "3.5",
				height: "16",
				fill: color,
				opacity: safeBars >= 3 ? 1 : .2
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "32",
				y: "2",
				width: "3.5",
				height: "22",
				fill: color,
				opacity: safeBars >= 4 ? 1 : .2
			})
		]
	});
};
var PixelMessageEnvelope = ({ color }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
	width: "28",
	height: "22",
	viewBox: "0 0 28 22",
	fill: "none",
	"aria-label": "Unread message",
	className: "shrink-0",
	style: { shapeRendering: "crispEdges" },
	children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			x: "1",
			y: "2",
			width: "26",
			height: "18",
			stroke: color,
			strokeWidth: "2.5"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M2.5 3.5L14 12.5L25.5 3.5",
			stroke: color,
			strokeWidth: "2.4",
			strokeLinejoin: "miter"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M2.5 18.5L10.5 10.5M25.5 18.5L17.5 10.5",
			stroke: color,
			strokeWidth: "1.9"
		})
	]
});
var PixelBatteryIcon = ({ percent, color }) => {
	const bars = getBatteryBars(percent);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		width: "32",
		height: "19",
		viewBox: "0 0 32 19",
		fill: "none",
		"aria-label": `Battery ${Math.round(percent)}%`,
		className: "shrink-0",
		style: { shapeRendering: "crispEdges" },
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "1",
				y: "6",
				width: "3",
				height: "7",
				fill: color
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "4",
				y: "2",
				width: "26",
				height: "15",
				stroke: color,
				strokeWidth: "2.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "7",
				y: "5",
				width: "4",
				height: "9",
				fill: color,
				opacity: bars >= 4 ? 1 : .18
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "12.5",
				y: "5",
				width: "4",
				height: "9",
				fill: color,
				opacity: bars >= 3 ? 1 : .18
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "18",
				y: "5",
				width: "4",
				height: "9",
				fill: color,
				opacity: bars >= 2 ? 1 : .18
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				x: "23.5",
				y: "5",
				width: "4",
				height: "9",
				fill: color,
				opacity: bars >= 1 ? 1 : .18
			})
		]
	});
};
var RetroScreenPreview = ({ design, frameRef, screenRef, visualScale = 1, className = "" }) => {
	const rawClipId = (0, import_react.useId)();
	const clipId = `retro-barrel-${rawClipId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const noiseId = `retro-noise-${rawClipId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const [liveTimeStr, setLiveTimeStr] = (0, import_react.useState)(() => {
		const now = /* @__PURE__ */ new Date();
		return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
	});
	(0, import_react.useEffect)(() => {
		if (!design.statusBar.useLiveClock) return;
		const tick = () => {
			const now = /* @__PURE__ */ new Date();
			setLiveTimeStr(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
		};
		tick();
		const id = setInterval(tick, 15e3);
		return () => clearInterval(id);
	}, [design.statusBar.useLiveClock]);
	const bgCss = (0, import_react.useMemo)(() => buildScreenBackgroundCss(design.background), [design.background]);
	const barrelD = (0, import_react.useMemo)(() => buildBarrelClipPathD(design.effects.vintageDistortion), [design.effects.vintageDistortion]);
	const mainFontFamily = getRetroFontFamily(design.text.fontId);
	const sigFontFamily = getRetroFontFamily(design.footer.signatureFontId);
	const displayClock = formatRetroClock(design.statusBar.useLiveClock ? liveTimeStr : design.statusBar.clockValue, design.statusBar.clockFormat);
	const effectsActive = design.effects.visible;
	const glowColor = design.background.color2 || design.background.color1 || "#FF9500";
	const hasPerspective = effectsActive && (design.effects.perspectiveX !== 0 || design.effects.perspectiveY !== 0);
	const framePadding = design.effects.blackBackdrop ? 32 : 0;
	const useClip = effectsActive && design.effects.vintageDistortion > 2;
	const textShadowStyle = effectsActive && design.effects.textShadow > 0 ? `${design.effects.textShadow * .6}px ${design.effects.textShadow * .8}px 0px rgba(0,0,0,${Math.min(.45, .14 + design.effects.textShadow * .05)})` : "none";
	const imgStyle = (0, import_react.useMemo)(() => {
		if (!design.image) return {};
		const img = design.image;
		let filter = "none";
		let mixBlendMode = "normal";
		if (img.blendMode === "retro-mono") {
			filter = "grayscale(1) contrast(1.45) brightness(0.95)";
			mixBlendMode = "multiply";
		} else if (img.blendMode === "multiply") mixBlendMode = "multiply";
		return {
			width: `${img.size}px`,
			height: "auto",
			maxWidth: "90%",
			maxHeight: "85%",
			objectFit: "contain",
			opacity: img.opacity,
			transform: `translate(${img.offsetX}px, ${img.offsetY}px) rotate(${img.rotation}deg)`,
			filter,
			mixBlendMode,
			imageRendering: img.blendMode === "retro-mono" ? "pixelated" : "auto",
			pointerEvents: "none",
			userSelect: "none"
		};
	}, [design.image]);
	const intrinsicWidth = design.effects.screenWidth + framePadding * 2;
	const intrinsicHeight = design.effects.screenHeight + framePadding * 2;
	const scaledWidth = Math.round(intrinsicWidth * visualScale);
	const scaledHeight = Math.round(intrinsicHeight * visualScale);
	const screenFilter = effectsActive ? `brightness(${design.background.brightness / 100 * (design.effects.brightness / 100)}) contrast(${design.effects.contrast / 100})` : `brightness(${design.background.brightness / 100})`;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: `relative shrink-0 ${className}`,
		style: {
			width: `${scaledWidth}px`,
			height: `${scaledHeight}px`
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "absolute top-0 left-0 flex items-center justify-center",
			style: {
				width: `${intrinsicWidth}px`,
				height: `${intrinsicHeight}px`,
				transform: visualScale !== 1 ? `scale(${visualScale})` : void 0,
				transformOrigin: "top left"
			},
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
				width: "0",
				height: "0",
				className: "absolute pointer-events-none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("defs", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("clipPath", {
					id: clipId,
					clipPathUnits: "objectBoundingBox",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: barrelD })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("filter", {
					id: noiseId,
					x: "0%",
					y: "0%",
					width: "100%",
					height: "100%",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("feTurbulence", {
						type: "fractalNoise",
						baseFrequency: "0.85",
						numOctaves: "2",
						stitchTiles: "stitch"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("feColorMatrix", {
						type: "saturate",
						values: "0"
					})]
				})] })
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				ref: frameRef,
				className: "relative flex items-center justify-center overflow-hidden",
				style: {
					backgroundColor: design.effects.blackBackdrop ? design.effects.backdropColor || "#000000" : "transparent",
					padding: `${framePadding}px`,
					borderRadius: design.effects.blackBackdrop ? "18px" : "0px",
					perspective: hasPerspective ? "1000px" : void 0
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					style: {
						transform: hasPerspective ? `rotateX(${design.effects.perspectiveX}deg) rotateY(${design.effects.perspectiveY}deg)` : void 0,
						transformStyle: "preserve-3d",
						filter: effectsActive && design.effects.screenGlow > 0 ? `drop-shadow(0 0 ${Math.round(design.effects.screenGlow * .48)}px ${glowColor}99)` : void 0
					},
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						ref: screenRef,
						className: "relative flex flex-col justify-between overflow-hidden select-none",
						style: {
							width: `${design.effects.screenWidth}px`,
							height: `${design.effects.screenHeight}px`,
							padding: `${design.effects.padding}px`,
							background: bgCss,
							borderRadius: useClip ? "0px" : `${design.effects.borderRadius}px`,
							clipPath: useClip ? `url(#${clipId})` : void 0,
							WebkitClipPath: useClip ? `url(#${clipId})` : void 0,
							filter: screenFilter
						},
						children: [
							effectsActive && design.effects.screenTexture > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								"aria-hidden": "true",
								className: "absolute inset-0 pointer-events-none",
								style: { background: `radial-gradient(ellipse 80% 78% at 50% 50%, rgba(255,255,255,${design.effects.screenTexture / 100 * .14}) 0%, rgba(0,0,0,0) 58%, rgba(0,0,0,${design.effects.screenTexture / 100 * .36}) 100%)` }
							}),
							effectsActive && design.effects.pixelGrid > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								"aria-hidden": "true",
								className: "absolute inset-0 pointer-events-none",
								style: {
									opacity: design.effects.pixelGrid / 100 * .28,
									backgroundImage: "linear-gradient(to right, rgba(0,0,0,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.22) 1px, transparent 1px)",
									backgroundSize: "3px 3px"
								}
							}),
							effectsActive && design.effects.scanlines > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								"aria-hidden": "true",
								className: "absolute inset-0 pointer-events-none",
								style: {
									opacity: design.effects.scanlines / 100 * .32,
									backgroundImage: "repeating-linear-gradient(to bottom, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 1px, transparent 1px, transparent 3px)"
								}
							}),
							effectsActive && design.effects.noise > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
								"aria-hidden": "true",
								className: "absolute inset-0 w-full h-full pointer-events-none",
								style: {
									opacity: design.effects.noise / 100 * .18,
									mixBlendMode: "overlay"
								},
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
									width: "100%",
									height: "100%",
									filter: `url(#${noiseId})`
								})
							}),
							design.image && design.image.visible && design.image.placement === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute inset-0 flex items-center justify-center pointer-events-none z-10",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: design.image.dataUrl,
									alt: design.image.name,
									style: imgStyle
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative z-20 flex items-center justify-between gap-2",
								style: {
									opacity: design.statusBar.visible ? 1 : 0,
									pointerEvents: "none",
									transform: `scale(${design.statusBar.scale})`,
									transformOrigin: "top center"
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2.5 min-w-0",
									children: [
										design.statusBar.showSignal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PixelAntennaSignal, {
											bars: design.statusBar.signalStrength,
											color: design.statusBar.iconColor
										}),
										design.statusBar.showNetwork && design.statusBar.networkLabel && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold leading-none tracking-tight",
											style: {
												fontFamily: "'Silkscreen', 'VT323', monospace",
												fontSize: "13px",
												color: design.statusBar.iconColor
											},
											children: design.statusBar.networkLabel
										}),
										design.statusBar.showMessage && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PixelMessageEnvelope, { color: design.statusBar.iconColor }),
										design.image && design.image.visible && design.image.placement === "statusbar" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: design.image.dataUrl,
											alt: design.image.name,
											style: {
												...imgStyle,
												maxHeight: "28px",
												width: `${Math.min(64, design.image.size)}px`
											}
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [
										design.statusBar.showClock && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold leading-none tabular-nums",
											style: {
												fontFamily: "'Silkscreen', 'VT323', monospace",
												fontSize: design.statusBar.clockFormat === "12h" ? "14px" : "18px",
												letterSpacing: "-0.5px",
												color: design.statusBar.iconColor,
												textShadow: textShadowStyle
											},
											children: displayClock
										}),
										design.statusBar.showBatteryPercent && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "font-bold leading-none tabular-nums",
											style: {
												fontFamily: "'Silkscreen', 'VT323', monospace",
												fontSize: "11px",
												color: design.statusBar.iconColor
											},
											children: [Math.round(design.statusBar.batteryPercent), "%"]
										}),
										design.statusBar.showBattery && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PixelBatteryIcon, {
											percent: design.statusBar.batteryPercent,
											color: design.statusBar.iconColor
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative z-20 flex-1 flex flex-col items-center justify-center min-h-0 py-3",
								children: [design.image && design.image.visible && design.image.placement === "center" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "mb-2 flex items-center justify-center",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
										src: design.image.dataUrl,
										alt: design.image.name,
										style: imgStyle
									})
								}), design.text.visible && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full break-words whitespace-pre-wrap",
									style: {
										fontFamily: mainFontFamily,
										fontSize: `${design.text.fontSize}px`,
										lineHeight: design.text.lineHeight,
										letterSpacing: `${design.text.letterSpacing}px`,
										textAlign: design.text.align,
										color: design.text.color,
										fontWeight: design.text.bold ? 700 : 400,
										transform: `translate(${design.text.offsetX}px, ${design.text.offsetY}px)`,
										textShadow: design.text.pixelEffect ? `${textShadowStyle !== "none" ? `${textShadowStyle}, ` : ""}0.4px 0 0 ${design.text.color}88` : textShadowStyle,
										WebkitFontSmoothing: design.text.pixelEffect ? "none" : "antialiased"
									},
									children: design.text.content
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative z-20 grid grid-cols-[1fr_auto_1fr] items-end gap-2 pt-1",
								style: { opacity: design.footer.visible ? 1 : 0 },
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-left leading-none truncate",
										style: {
											opacity: design.footer.showSoftkeys ? 1 : 0,
											fontFamily: "'Silkscreen', 'Pixelify Sans', 'Noto Sans Bengali', monospace",
											fontSize: "18px",
											fontWeight: 700,
											color: design.statusBar.iconColor,
											textShadow: textShadowStyle
										},
										children: design.footer.menuLabel || "Menu"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col items-center justify-end min-w-0",
										children: [design.image && design.image.visible && design.image.placement === "signature" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: design.image.dataUrl,
											alt: design.image.name,
											className: "mb-0.5",
											style: {
												...imgStyle,
												maxHeight: "42px",
												width: `${Math.min(110, design.image.size)}px`
											}
										}), design.footer.signatureVisible && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "leading-none whitespace-nowrap",
											style: {
												fontFamily: sigFontFamily,
												fontSize: `${design.footer.signatureSize}px`,
												fontWeight: 700,
												color: design.footer.signatureColor,
												transform: `translate(${design.footer.signatureOffsetX}px, ${design.footer.signatureOffsetY}px)`,
												textShadow: textShadowStyle
											},
											children: design.footer.signature
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-right leading-none truncate",
										style: {
											opacity: design.footer.showSoftkeys ? 1 : 0,
											fontFamily: "'Silkscreen', 'Pixelify Sans', 'Noto Sans Bengali', monospace",
											fontSize: "18px",
											fontWeight: 700,
											color: design.statusBar.iconColor,
											textShadow: textShadowStyle
										},
										children: design.footer.backLabel || "Back"
									})
								]
							})
						]
					})
				})
			})]
		})
	});
};
// src/components/RetroSms/StatusBarEditor.tsx
var ToggleRow = ({ label, checked, onToggle }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
	type: "button",
	onClick: onToggle,
	className: `w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs transition-colors min-h-[42px] ${checked ? "bg-[#FF9900]/12 border-[#FF9900]/60 text-white" : "bg-neutral-900 border-white/10 text-neutral-400 hover:text-neutral-200"}`,
	children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "font-mono text-[11px]",
		children: checked ? "Shown" : "Hidden"
	})]
});
var StatusBarEditor = ({ statusBar, onChange }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
				label: "Entire Status Bar",
				checked: statusBar.visible,
				onToggle: () => onChange({ visible: !statusBar.visible })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Signal Icon",
						checked: statusBar.showSignal,
						onToggle: () => onChange({ showSignal: !statusBar.showSignal })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "SMS Icon",
						checked: statusBar.showMessage,
						onToggle: () => onChange({ showMessage: !statusBar.showMessage })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Network Tag",
						checked: statusBar.showNetwork,
						onToggle: () => onChange({ showNetwork: !statusBar.showNetwork })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Battery Icon",
						checked: statusBar.showBattery,
						onToggle: () => onChange({ showBattery: !statusBar.showBattery })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Battery %",
						checked: statusBar.showBatteryPercent,
						onToggle: () => onChange({ showBatteryPercent: !statusBar.showBatteryPercent })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleRow, {
						label: "Digital Clock",
						checked: statusBar.showClock,
						onToggle: () => onChange({ showClock: !statusBar.showClock })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "space-y-1 block",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex justify-between text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-neutral-300",
						children: "Signal Strength"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "font-mono tabular-nums text-neutral-400",
						children: [statusBar.signalStrength, " / 4 bars"]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "range",
					min: 0,
					max: 4,
					step: 1,
					value: statusBar.signalStrength,
					onChange: (e) => onChange({ signalStrength: Number(e.target.value) }),
					className: "w-full accent-[#FF9900]"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "space-y-1 block",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex justify-between text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-neutral-300",
						children: "Battery Level"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "font-mono tabular-nums text-neutral-400",
						children: [statusBar.batteryPercent, "%"]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "range",
					min: 0,
					max: 100,
					step: 1,
					value: statusBar.batteryPercent,
					onChange: (e) => onChange({ batteryPercent: Number(e.target.value) }),
					className: "w-full accent-[#FF9900]"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "space-y-1 block",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-xs text-neutral-300 block",
					children: "Network Label"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						maxLength: 6,
						value: statusBar.networkLabel,
						onChange: (e) => onChange({ networkLabel: e.target.value.toUpperCase() }),
						className: "flex-1 min-w-0 rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#FF9900]"
					}), [
						"2G",
						"E",
						"3G",
						"4G"
					].map((net) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onChange({
							networkLabel: net,
							showNetwork: true
						}),
						className: "px-2.5 py-2 rounded-lg text-[11px] font-mono bg-neutral-900 border border-white/10 text-neutral-300 hover:border-[#FF9900]/60 min-h-[36px]",
						children: net
					}, net))]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-2 border-t border-white/10 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-xs font-medium text-neutral-300",
							children: "Clock Format"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10",
							children: ["24h", "12h"].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => onChange({ clockFormat: f }),
								className: `px-3 py-1.5 rounded text-xs font-mono transition-colors ${statusBar.clockFormat === f ? "bg-[#FF9900] text-black" : "text-neutral-300 hover:bg-white/5"}`,
								children: f
							}, f))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2 items-end",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Custom Clock Time"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "time",
								value: statusBar.clockValue,
								disabled: statusBar.useLiveClock,
								onChange: (e) => onChange({
									clockValue: e.target.value,
									useLiveClock: false
								}),
								className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono tabular-nums text-white disabled:opacity-45 focus:outline-none focus:border-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onChange({ useLiveClock: !statusBar.useLiveClock }),
							className: `px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[38px] ${statusBar.useLiveClock ? "bg-[#FF9900]/16 border-[#FF9900] text-white" : "bg-neutral-900 border-white/10 text-neutral-300 hover:border-white/25"}`,
							children: statusBar.useLiveClock ? "Live Clock On" : "Use Live Time"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Icon & Softkey Color"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "color",
									value: /^#[0-9a-f]{6}$/i.test(statusBar.iconColor) ? statusBar.iconColor : "#0B0702",
									onChange: (e) => onChange({ iconColor: e.target.value }),
									className: "w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: statusBar.iconColor,
									onChange: (e) => onChange({ iconColor: e.target.value }),
									className: "w-full min-w-0 bg-transparent text-[11px] font-mono tabular-nums text-white focus:outline-none"
								})]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Bar Scale"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [Math.round(statusBar.scale * 100), "%"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: .75,
								max: 1.3,
								step: .05,
								value: statusBar.scale,
								onChange: (e) => onChange({ scale: Number(e.target.value) }),
								className: "w-full accent-[#FF9900]"
							})]
						})]
					})
				]
			})
		]
	});
};
// src/components/RetroSms/FontSelector.tsx
var FontSelector = ({ value, onChange, label = "Font Family" }) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-baseline justify-between gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-xs font-medium text-neutral-300",
				children: label
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-[11px] text-neutral-500",
				children: "Bengali-safe fallback"
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "grid grid-cols-1 gap-1.5",
			children: RETRO_FONT_OPTIONS.map((font) => {
				const active = value === font.id;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onChange(font.id),
					className: `w-full text-left px-3 py-2.5 rounded-lg border transition-colors min-h-[48px] flex items-center justify-between gap-3 ${active ? "bg-[#FF9900]/14 border-[#FF9900]/70 text-white" : "bg-neutral-900/70 border-white/10 text-neutral-300 hover:border-white/25"}`,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-medium truncate",
							children: font.label
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-neutral-400 truncate",
							children: font.hint
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-sm shrink-0 text-amber-300",
						style: { fontFamily: font.family },
						children: "Ab / বাংলা"
					})]
				}, font.id);
			})
		})]
	});
};
// src/components/RetroSms/TextEditorPanel.tsx
var TextEditorPanel = ({ text, footer, onTextChange, onFooterChange }) => {
	const alignments = [
		{
			id: "left",
			label: "Left",
			icon: TextAlignStart
		},
		{
			id: "center",
			label: "Center",
			icon: TextAlignCenter
		},
		{
			id: "right",
			label: "Right",
			icon: TextAlignEnd
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "retro-sms-message",
						className: "text-xs font-medium text-neutral-200",
						children: "Message Text (বাংলা / English)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => onTextChange({ content: "" }),
						className: "text-[11px] text-neutral-400 hover:text-white transition-colors",
						children: "Clear"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
					id: "retro-sms-message",
					rows: 5,
					value: text.content,
					onChange: (e) => onTextChange({ content: e.target.value }),
					placeholder: "বাংলা বা English SMS লিখুন...",
					className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2.5 text-sm leading-relaxed text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9900]",
					style: { fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] text-neutral-400 block",
						children: "Alignment"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10",
						children: alignments.map((a) => {
							const Icon = a.icon;
							const active = text.align === a.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": `Align ${a.label}`,
								onClick: () => onTextChange({ align: a.id }),
								className: `flex items-center justify-center rounded-md min-h-[36px] transition-colors ${active ? "bg-[#FF9900] text-black" : "text-neutral-300 hover:bg-white/5"}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4" })
							}, a.id);
						})
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "space-y-1.5 block",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] text-neutral-400 block",
						children: "Text Color"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5 min-h-[44px]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "color",
							value: /^#[0-9a-f]{6}$/i.test(text.color) ? text.color : "#0B0702",
							onChange: (e) => onTextChange({ color: e.target.value }),
							className: "w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: text.color,
							onChange: (e) => onTextChange({ color: e.target.value }),
							className: "w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-2 gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onTextChange({ bold: !text.bold }),
					className: `px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${text.bold ? "bg-[#FF9900]/16 border-[#FF9900]/70 text-white" : "bg-neutral-900 border-white/10 text-neutral-400 hover:text-white"}`,
					children: ["Bold Weight: ", text.bold ? "On" : "Off"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onTextChange({ pixelEffect: !text.pixelEffect }),
					className: `px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${text.pixelEffect ? "bg-[#FF9900]/16 border-[#FF9900]/70 text-white" : "bg-neutral-900 border-white/10 text-neutral-400 hover:text-white"}`,
					children: ["Pixel Crisp: ", text.pixelEffect ? "On" : "Off"]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-neutral-300",
								children: "Font Size"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-neutral-400",
								children: [text.fontSize, "px"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "range",
							min: 14,
							max: 48,
							value: text.fontSize,
							onChange: (e) => onTextChange({ fontSize: Number(e.target.value) }),
							className: "w-full accent-[#FF9900]"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-neutral-300",
								children: "Line Spacing"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono tabular-nums text-neutral-400",
								children: text.lineHeight.toFixed(2)
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "range",
							min: 1,
							max: 2.2,
							step: .05,
							value: text.lineHeight,
							onChange: (e) => onTextChange({ lineHeight: Number(e.target.value) }),
							className: "w-full accent-[#FF9900]"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-neutral-300",
								children: "Letter Spacing"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-mono tabular-nums text-neutral-400",
								children: [text.letterSpacing.toFixed(1), "px"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "range",
							min: -1.5,
							max: 6,
							step: .2,
							value: text.letterSpacing,
							onChange: (e) => onTextChange({ letterSpacing: Number(e.target.value) }),
							className: "w-full accent-[#FF9900]"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Offset X"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [text.offsetX, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -100,
								max: 100,
								value: text.offsetX,
								onChange: (e) => onTextChange({ offsetX: Number(e.target.value) }),
								className: "w-full accent-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Offset Y"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [text.offsetY, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -110,
								max: 110,
								value: text.offsetY,
								onChange: (e) => onTextChange({ offsetY: Number(e.target.value) }),
								className: "w-full accent-[#FF9900]"
							})]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pt-2 border-t border-white/10",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FontSelector, {
					label: "Message Font",
					value: text.fontId,
					onChange: (fontId) => onTextChange({ fontId })
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-4 border-t border-white/10 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-semibold text-white",
							children: "Bottom Signature & Softkeys"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onFooterChange({ signatureVisible: !footer.signatureVisible }),
							className: "text-[11px] text-[#FF9900] hover:underline",
							children: footer.signatureVisible ? "Hide signature" : "Show signature"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "space-y-1 block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-neutral-400 block",
							children: "Signature Text"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "text",
							value: footer.signature,
							onChange: (e) => onFooterChange({ signature: e.target.value }),
							placeholder: "Tukutuku / Faisal Ahmed / FSL TRADER",
							className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9900]"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-1.5",
						children: [
							"Tukutuku",
							"Faisal Ahmed",
							"FSL TRADER",
							"FAIZA AI"
						].map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => onFooterChange({
								signature: preset,
								signatureVisible: true
							}),
							className: "px-2.5 py-1.5 rounded-md text-[11px] bg-neutral-900 border border-white/10 text-neutral-300 hover:border-[#FF9900]/60 hover:text-white transition-colors",
							children: preset
						}, preset))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Bottom-Left Label"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: footer.menuLabel,
								onChange: (e) => onFooterChange({ menuLabel: e.target.value }),
								className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Bottom-Right Label"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: footer.backLabel,
								onChange: (e) => onFooterChange({ backLabel: e.target.value }),
								className: "w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9900]"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Signature Size"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [footer.signatureSize, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: 12,
								max: 38,
								value: footer.signatureSize,
								onChange: (e) => onFooterChange({ signatureSize: Number(e.target.value) }),
								className: "w-full accent-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[11px] text-neutral-400 block",
								children: "Signature Color"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "color",
									value: /^#[0-9a-f]{6}$/i.test(footer.signatureColor) ? footer.signatureColor : "#0B0702",
									onChange: (e) => onFooterChange({ signatureColor: e.target.value }),
									className: "w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: footer.signatureColor,
									onChange: (e) => onFooterChange({ signatureColor: e.target.value }),
									className: "w-full min-w-0 bg-transparent text-[11px] font-mono tabular-nums text-white focus:outline-none"
								})]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Sig. Offset X"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [footer.signatureOffsetX, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -80,
								max: 80,
								value: footer.signatureOffsetX,
								onChange: (e) => onFooterChange({ signatureOffsetX: Number(e.target.value) }),
								className: "w-full accent-[#FF9900]"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "space-y-1 block",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-neutral-400",
									children: "Sig. Offset Y"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums text-neutral-400",
									children: [footer.signatureOffsetY, "px"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "range",
								min: -30,
								max: 20,
								value: footer.signatureOffsetY,
								onChange: (e) => onFooterChange({ signatureOffsetY: Number(e.target.value) }),
								className: "w-full accent-[#FF9900]"
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onFooterChange({ showSoftkeys: !footer.showSoftkeys }),
						className: `w-full px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${footer.showSoftkeys ? "bg-[#FF9900]/14 border-[#FF9900]/60 text-white" : "bg-neutral-900 border-white/10 text-neutral-400"}`,
						children: ["Menu / Back Labels: ", footer.showSoftkeys ? "Visible" : "Hidden"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FontSelector, {
						label: "Signature Font",
						value: footer.signatureFontId,
						onChange: (signatureFontId) => onFooterChange({ signatureFontId })
					})
				]
			})
		]
	});
};
// src/services/retroSmsStorage.ts
var AUTOSAVE_KEY = "faiza_retro_sms_autosave_v1";
var SAVED_LIST_KEY = "faiza_retro_sms_saved_designs_v1";
var MAX_SAVED_DESIGNS = 24;
function canUseStorage() {
	try {
		return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
	} catch {
		return false;
	}
}
function mergeWithDefaults(partial) {
	const base = cloneDesign(DEFAULT_RETRO_DESIGN);
	if (!partial || typeof partial !== "object") return base;
	const p = partial;
	return {
		name: typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 64) : base.name,
		background: {
			...base.background,
			...p.background || {}
		},
		text: {
			...base.text,
			...p.text || {}
		},
		footer: {
			...base.footer,
			...p.footer || {}
		},
		statusBar: {
			...base.statusBar,
			...p.statusBar || {}
		},
		image: p.image && typeof p.image === "object" && typeof p.image.dataUrl === "string" ? { ...p.image } : null,
		effects: {
			...base.effects,
			...p.effects || {}
		}
	};
}
function loadAutosavedDesign() {
	if (!canUseStorage()) return cloneDesign(DEFAULT_RETRO_DESIGN);
	try {
		const raw = window.localStorage.getItem(AUTOSAVE_KEY);
		if (!raw) return cloneDesign(DEFAULT_RETRO_DESIGN);
		return mergeWithDefaults(JSON.parse(raw));
	} catch {
		return cloneDesign(DEFAULT_RETRO_DESIGN);
	}
}
function persistAutosavedDesign(design) {
	if (!canUseStorage()) return false;
	try {
		window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(design));
		return true;
	} catch {
		try {
			const withoutImage = {
				...design,
				image: null
			};
			window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(withoutImage));
		} catch {}
		return false;
	}
}
function loadSavedDesigns() {
	if (!canUseStorage()) return [];
	try {
		const raw = window.localStorage.getItem(SAVED_LIST_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((item) => item && typeof item.id === "string" && item.design).map((item) => ({
			id: String(item.id),
			name: typeof item.name === "string" ? item.name : "Saved Design",
			savedAt: typeof item.savedAt === "string" ? item.savedAt : (/* @__PURE__ */ new Date()).toISOString(),
			design: mergeWithDefaults(item.design)
		}));
	} catch {
		return [];
	}
}
function saveNamedDesign(name, design) {
	const existing = loadSavedDesigns();
	const cleanName = name.trim().slice(0, 60) || design.name || "Untitled Retro SMS";
	const next = [{
		id: `retro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
		name: cleanName,
		savedAt: (/* @__PURE__ */ new Date()).toISOString(),
		design: cloneDesign({
			...design,
			name: cleanName
		})
	}, ...existing].slice(0, MAX_SAVED_DESIGNS);
	if (!canUseStorage()) return {
		ok: false,
		items: existing,
		error: "Browser storage is unavailable."
	};
	try {
		window.localStorage.setItem(SAVED_LIST_KEY, JSON.stringify(next));
		return {
			ok: true,
			items: next
		};
	} catch {
		return {
			ok: false,
			items: existing,
			error: "Storage is full. Try removing an old design or using a smaller image."
		};
	}
}
function deleteSavedDesign(id) {
	const next = loadSavedDesigns().filter((d) => d.id !== id);
	if (canUseStorage()) try {
		window.localStorage.setItem(SAVED_LIST_KEY, JSON.stringify(next));
	} catch {}
	return next;
}
// src/pages/RetroSms/RetroSmsStudioPage.tsx
var RetroSmsStudioPage = () => {
	const [design, setDesign] = (0, import_react.useState)(() => loadAutosavedDesign());
	const [past, setPast] = (0, import_react.useState)([]);
	const [future, setFuture] = (0, import_react.useState)([]);
	const [savedDesigns, setSavedDesigns] = (0, import_react.useState)(() => loadSavedDesigns());
	const [leftTab, setLeftTab] = (0, import_react.useState)("text");
	const [rightTab, setRightTab] = (0, import_react.useState)("presets");
	const [mobileTab, setMobileTab] = (0, import_react.useState)("text");
	const [mobilePreviewVisible, setMobilePreviewVisible] = (0, import_react.useState)(true);
	const [fullscreenPreview, setFullscreenPreview] = (0, import_react.useState)(false);
	const [exportSettings, setExportSettings] = (0, import_react.useState)({
		format: "png",
		scope: "framed",
		preset: "high",
		customWidth: 1080,
		customHeight: 1920,
		jpgQuality: .94
	});
	const [exporting, setExporting] = (0, import_react.useState)(false);
	const [exportMessage, setExportMessage] = (0, import_react.useState)(null);
	const [exportError, setExportError] = (0, import_react.useState)(null);
	const [exportedResult, setExportedResult] = (0, import_react.useState)(null);
	const [sharingExport, setSharingExport] = (0, import_react.useState)(false);
	const [saveToast, setSaveToast] = (0, import_react.useState)(null);
	const [viewport, setViewport] = (0, import_react.useState)(() => typeof window !== "undefined" ? {
		width: window.innerWidth,
		height: window.innerHeight
	} : {
		width: 1280,
		height: 800
	});
	const frameRef = (0, import_react.useRef)(null);
	const screenRef = (0, import_react.useRef)(null);
	const historyDebounceRef = (0, import_react.useRef)(null);
	const pendingSnapshotRef = (0, import_react.useRef)(null);
	const exportedUrlRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		exportedUrlRef.current = exportedResult?.previewUrl ?? null;
	}, [exportedResult]);
	(0, import_react.useEffect)(() => {
		return () => {
			if (exportedUrlRef.current) URL.revokeObjectURL(exportedUrlRef.current);
		};
	}, []);
	const closeExportModal = (0, import_react.useCallback)(() => {
		setExportedResult((prev) => {
			if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
			return null;
		});
	}, []);
	(0, import_react.useEffect)(() => {
		const onResize = () => setViewport({
			width: window.innerWidth,
			height: window.innerHeight
		});
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	(0, import_react.useEffect)(() => {
		const timer = window.setTimeout(() => {
			persistAutosavedDesign(design);
		}, 350);
		return () => window.clearTimeout(timer);
	}, [design]);
	const commitChange = (0, import_react.useCallback)((updater, immediate = false) => {
		setDesign((prev) => {
			const next = updater(prev);
			if (immediate) {
				if (historyDebounceRef.current) {
					window.clearTimeout(historyDebounceRef.current);
					historyDebounceRef.current = null;
				}
				pendingSnapshotRef.current = null;
				setPast((h) => [...h.slice(-39), cloneDesign(prev)]);
				setFuture([]);
			} else {
				if (!pendingSnapshotRef.current) pendingSnapshotRef.current = cloneDesign(prev);
				if (historyDebounceRef.current) window.clearTimeout(historyDebounceRef.current);
				historyDebounceRef.current = window.setTimeout(() => {
					if (pendingSnapshotRef.current) {
						const snap = pendingSnapshotRef.current;
						setPast((h) => [...h.slice(-39), snap]);
						setFuture([]);
						pendingSnapshotRef.current = null;
					}
				}, 300);
			}
			return next;
		});
	}, []);
	const handleUndo = (0, import_react.useCallback)(() => {
		if (past.length === 0) return;
		const previous = past[past.length - 1];
		setFuture((f) => [cloneDesign(design), ...f.slice(0, 39)]);
		setPast((p) => p.slice(0, -1));
		setDesign(cloneDesign(previous));
	}, [design, past]);
	const handleRedo = (0, import_react.useCallback)(() => {
		if (future.length === 0) return;
		const next = future[0];
		setPast((p) => [...p.slice(-39), cloneDesign(design)]);
		setFuture((f) => f.slice(1));
		setDesign(cloneDesign(next));
	}, [design, future]);
	(0, import_react.useEffect)(() => {
		const onKeyDown = (e) => {
			if (e.key === "Escape") {
				if (exportedResult) {
					closeExportModal();
					return;
				}
				if (fullscreenPreview) {
					setFullscreenPreview(false);
					return;
				}
			}
			const target = e.target;
			if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable) return;
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
				e.preventDefault();
				if (e.shiftKey) handleRedo();
				else handleUndo();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [
		closeExportModal,
		exportedResult,
		fullscreenPreview,
		handleRedo,
		handleUndo
	]);
	const handleSelectTheme = (themeId) => {
		const preset = RETRO_THEME_PRESETS.find((t) => t.id === themeId);
		if (!preset) return;
		commitChange((prev) => ({
			...prev,
			background: {
				...preset.background,
				themeId: preset.id
			},
			text: {
				...prev.text,
				color: preset.textColor
			},
			footer: {
				...prev.footer,
				signatureColor: preset.textColor
			},
			statusBar: {
				...prev.statusBar,
				iconColor: preset.textColor
			}
		}), true);
	};
	const handleSelectTemplate = (template) => {
		commitChange((prev) => applyTemplateToDesign(prev, template), true);
	};
	const handleToggleLayer = (layer) => {
		commitChange((prev) => {
			switch (layer) {
				case "statusbar": return {
					...prev,
					statusBar: {
						...prev.statusBar,
						visible: !prev.statusBar.visible
					}
				};
				case "message": return {
					...prev,
					text: {
						...prev.text,
						visible: !prev.text.visible
					}
				};
				case "image": return prev.image ? {
					...prev,
					image: {
						...prev.image,
						visible: !prev.image.visible
					}
				} : prev;
				case "footer": return {
					...prev,
					footer: {
						...prev.footer,
						visible: !prev.footer.visible
					}
				};
				case "effects": return {
					...prev,
					effects: {
						...prev.effects,
						visible: !prev.effects.visible
					}
				};
				default: return prev;
			}
		}, true);
	};
	const handleReset = () => {
		commitChange(() => cloneDesign(DEFAULT_RETRO_DESIGN), true);
		setSaveToast("Reset to Classic Orange Nokia");
		window.setTimeout(() => setSaveToast(null), 2200);
	};
	const handleSaveDesign = (name) => {
		const result = saveNamedDesign(name, design);
		setSavedDesigns(result.items);
		if (result.ok) setSaveToast(`Saved "${name}"`);
		else setSaveToast(result.error || "Could not save design.");
		window.setTimeout(() => setSaveToast(null), 2600);
	};
	const handleLoadDesign = (saved) => {
		commitChange(() => cloneDesign(saved.design), true);
		setSaveToast(`Loaded "${saved.name}"`);
		window.setTimeout(() => setSaveToast(null), 2200);
	};
	const handleDeleteDesign = (id) => {
		setSavedDesigns(deleteSavedDesign(id));
	};
	const handleExport = async () => {
		const targetNode = exportSettings.scope === "screen" ? screenRef.current : frameRef.current;
		setExporting(true);
		setExportError(null);
		setExportMessage(null);
		try {
			const result = await exportRetroSmsImage({
				targetNode,
				design,
				designName: design.name,
				backdropColor: design.effects.backdropColor || "#000000",
				settings: exportSettings
			});
			setExportedResult((prev) => {
				if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
				return result;
			});
			setExportMessage(result.autoDownloaded ? `Downloaded ${result.filename} (${formatFileSize(result.byteSize)})` : `Image ready — tap Share or Download below`);
			window.setTimeout(() => setExportMessage(null), 5e3);
		} catch (err) {
			setExportError(err instanceof Error ? err.message : "Export failed. Try lowering custom dimensions.");
		} finally {
			setExporting(false);
		}
	};
	const handleDownloadAgain = () => {
		if (!exportedResult) return;
		if (triggerBlobDownload(exportedResult.blob, exportedResult.filename)) {
			setExportMessage(`Download started: ${exportedResult.filename}`);
			setExportError(null);
			window.setTimeout(() => setExportMessage(null), 4e3);
		} else setExportError("Direct download blocked here. Use Share / Save or long-press the image.");
	};
	const handleShareExport = async () => {
		if (!exportedResult) return;
		setSharingExport(true);
		setExportError(null);
		try {
			const outcome = await shareExportedImage(exportedResult.blob, exportedResult.filename, exportedResult.mimeType);
			if (outcome.shared) {
				setExportMessage(`Shared ${exportedResult.filename}`);
				window.setTimeout(() => setExportMessage(null), 4e3);
			} else if (!outcome.supported) setExportError("Share menu unavailable here. Use Download File or long-press the image.");
			else if (!outcome.cancelled) setExportError("Could not open share menu. Long-press the image to save.");
		} finally {
			setSharingExport(false);
		}
	};
	const framePad = design.effects.blackBackdrop ? 64 : 0;
	const totalW = design.effects.screenWidth + framePad;
	const totalH = design.effects.screenHeight + framePad;
	const ambientGlowColor = design.background.color2 || design.background.color1 || "#FF9500";
	const visualScale = (0, import_react.useMemo)(() => {
		if (viewport.width < 640) {
			const maxW = Math.max(220, viewport.width - 36);
			const maxH = Math.max(220, Math.min(340, viewport.height * .42));
			return Math.min(1, maxW / totalW, maxH / totalH);
		}
		if (viewport.width < 1024) {
			const maxW = Math.max(280, viewport.width - 72);
			const maxH = Math.max(260, Math.min(420, viewport.height * .48));
			return Math.min(1, maxW / totalW, maxH / totalH);
		}
		const colW = viewport.width < 1380 ? viewport.width - 700 : viewport.width - 740;
		const availW = Math.max(260, colW);
		const availH = Math.max(280, viewport.height - 210);
		return Math.min(1.06, Math.max(.5, Math.min(availW / totalW, availH / totalH)));
	}, [
		totalH,
		totalW,
		viewport.height,
		viewport.width
	]);
	const fullscreenScale = (0, import_react.useMemo)(() => {
		const availW = Math.max(240, viewport.width - 48);
		const availH = Math.max(240, viewport.height - 140);
		return Math.min(1.35, Math.max(.45, Math.min(availW / totalW, availH / totalH)));
	}, [
		totalH,
		totalW,
		viewport.height,
		viewport.width
	]);
	const leftTabs = [
		{
			id: "text",
			label: "Text",
			icon: Type
		},
		{
			id: "color",
			label: "Colors",
			icon: Palette
		},
		{
			id: "image",
			label: "Image",
			icon: Image$1
		},
		{
			id: "status",
			label: "Bar",
			icon: Monitor
		},
		{
			id: "fx",
			label: "Effects",
			icon: SlidersVertical
		}
	];
	const mobileTabs = [
		{
			id: "text",
			label: "Text",
			icon: Type
		},
		{
			id: "color",
			label: "Colors",
			icon: Palette
		},
		{
			id: "image",
			label: "Image",
			icon: Image$1
		},
		{
			id: "status",
			label: "Bar",
			icon: Monitor
		},
		{
			id: "fx",
			label: "Effects",
			icon: SlidersVertical
		},
		{
			id: "presets",
			label: "Presets",
			icon: LayoutGrid
		},
		{
			id: "layers",
			label: "Layers",
			icon: Layers
		},
		{
			id: "export",
			label: "Export",
			icon: Download
		}
	];
	const renderLeftContent = (tab) => {
		switch (tab) {
			case "text": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TextEditorPanel, {
				text: design.text,
				footer: design.footer,
				onTextChange: (patch) => commitChange((p) => ({
					...p,
					text: {
						...p.text,
						...patch
					}
				})),
				onFooterChange: (patch) => commitChange((p) => ({
					...p,
					footer: {
						...p.footer,
						...patch
					}
				}))
			});
			case "color": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GradientEditor, {
				background: design.background,
				onChange: (patch) => commitChange((p) => ({
					...p,
					background: {
						...p.background,
						...patch
					}
				})),
				onSelectTheme: handleSelectTheme
			});
			case "image": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImageUploadPanel, {
				image: design.image,
				onChange: (nextImg) => commitChange((p) => ({
					...p,
					image: nextImg
				}), true)
			});
			case "status": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusBarEditor, {
				statusBar: design.statusBar,
				onChange: (patch) => commitChange((p) => ({
					...p,
					statusBar: {
						...p.statusBar,
						...patch
					}
				}))
			});
			case "fx": return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AdvancedEffectsPanel, {
				effects: design.effects,
				onChange: (patch) => commitChange((p) => ({
					...p,
					effects: {
						...p.effects,
						...patch
					}
				}))
			});
		}
	};
	const renderExportPanel = () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExportPanel, {
		design,
		exportSettings,
		onExportSettingsChange: (patch) => setExportSettings((s) => ({
			...s,
			...patch
		})),
		onExport: handleExport,
		exporting,
		exportMessage,
		exportError,
		savedDesigns,
		onSaveDesign: handleSaveDesign,
		onLoadDesign: handleLoadDesign,
		onDeleteDesign: handleDeleteDesign
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex-1 h-full min-h-0 flex flex-col bg-[#08080A] text-neutral-100 overflow-hidden",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "shrink-0 h-14 px-3 sm:px-5 border-b border-white/[0.08] bg-[#101014]/95 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-3 z-20",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "w-2.5 h-2.5 rounded-sm shrink-0 shadow-[0_0_10px_#FF9900]",
						style: { backgroundColor: ambientGlowColor },
						"aria-hidden": "true"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex items-baseline gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "font-display text-sm sm:text-base font-semibold text-white truncate whitespace-nowrap tracking-tight",
							children: "Retro SMS Studio"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "hidden md:inline text-[11px] text-neutral-500 whitespace-nowrap",
							children: "by Faisal Ahmed"
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 sm:gap-2 shrink-0",
					children: [
						saveToast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "hidden md:inline text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-md whitespace-nowrap",
							children: saveToast
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: past.length === 0,
							onClick: handleUndo,
							"aria-label": "Undo",
							title: "Undo (Ctrl+Z)",
							className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 disabled:opacity-30 transition-colors",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Undo2, { className: "w-4 h-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: future.length === 0,
							onClick: handleRedo,
							"aria-label": "Redo",
							title: "Redo (Ctrl+Shift+Z)",
							className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 disabled:opacity-30 transition-colors",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Redo2, { className: "w-4 h-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: handleReset,
							"aria-label": "Reset design",
							title: "Reset to Classic Orange Nokia",
							className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 transition-colors",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-4 h-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => handleSaveDesign(design.name),
							"aria-label": "Quick save design",
							title: "Save snapshot locally",
							className: "hidden sm:inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-white/10 bg-white/[0.02] text-xs font-medium text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 whitespace-nowrap transition-colors",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "w-3.5 h-3.5 text-[#FF9900]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save" })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setFullscreenPreview(true),
							"aria-label": "Full-screen preview",
							title: "Full-screen preview",
							className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-neutral-200 hover:bg-white/[0.08] hover:border-white/20 transition-colors",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "w-4 h-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void handleExport(),
							disabled: exporting,
							className: "inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-[36px] rounded-lg bg-[#FF9900] hover:bg-[#FFA726] text-black text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 shadow-[0_0_20px_rgba(255,153,0,0.2)]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "hidden sm:inline",
								children: exporting ? "Exporting..." : "Export"
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "hidden lg:grid lg:grid-cols-[340px_minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)] flex-1 h-full min-h-0 overflow-hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
						className: "flex flex-col h-full min-h-0 overflow-hidden border-r border-white/[0.08] bg-[#111115]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "shrink-0 grid grid-cols-5 gap-1 p-2 border-b border-white/[0.08] bg-[#0E0E12]",
							children: leftTabs.map((t) => {
								const Icon = t.icon;
								const active = leftTab === t.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setLeftTab(t.id),
									className: `flex flex-col items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition-all ${active ? "bg-[#FF9900]/16 text-[#FFB340] ring-1 ring-[#FF9900]/40" : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.05]"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "whitespace-nowrap",
										children: t.label
									})]
								}, t.id);
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 pb-12 touch-pan-y",
							children: renderLeftContent(leftTab)
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "relative flex flex-col items-center justify-center h-full min-w-0 min-h-0 overflow-hidden bg-[#060608] p-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								"aria-hidden": "true",
								className: "pointer-events-none absolute inset-0 opacity-20 transition-colors duration-300",
								style: { background: `radial-gradient(ellipse 52% 48% at 50% 48%, ${ambientGlowColor}55 0%, transparent 72%)` }
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "relative z-10 flex-1 w-full flex items-center justify-center min-h-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RetroScreenPreview, {
									design,
									frameRef: viewport.width >= 1024 ? frameRef : void 0,
									screenRef: viewport.width >= 1024 ? screenRef : void 0,
									visualScale
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative z-10 shrink-0 pt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-neutral-500 tabular-nums",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-neutral-300 font-medium",
										children: design.name
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										design.effects.screenWidth,
										" × ",
										design.effects.screenHeight,
										"px"
									] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										"Zoom ",
										Math.round(visualScale * 100),
										"%"
									] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Ctrl+Z Undo" })
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
						className: "flex flex-col h-full min-h-0 overflow-hidden border-l border-white/[0.08] bg-[#111115]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "shrink-0 grid grid-cols-3 gap-1 p-2 border-b border-white/[0.08] bg-[#0E0E12]",
							children: [
								{
									id: "presets",
									label: "Presets",
									icon: LayoutGrid
								},
								{
									id: "layers",
									label: "Layers",
									icon: Layers
								},
								{
									id: "export",
									label: "Export",
									icon: Download
								}
							].map((t) => {
								const Icon = t.icon;
								const active = rightTab === t.id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setRightTab(t.id),
									className: `flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${active ? "bg-[#FF9900]/16 text-[#FFB340] ring-1 ring-[#FF9900]/40" : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.05]"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.label })]
								}, t.id);
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-4 pb-12 touch-pan-y",
							children: [
								rightTab === "presets" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PresetGallery, {
									activeName: design.name,
									onSelectTemplate: handleSelectTemplate
								}),
								rightTab === "layers" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayerManager, {
									design,
									onToggleLayer: handleToggleLayer,
									onJumpToTab: (tab) => setLeftTab(tab)
								}),
								rightTab === "export" && renderExportPanel()
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "lg:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y bg-[#08080A]",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "relative bg-[#060608] border-b border-white/[0.08]",
						children: [mobilePreviewVisible && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "relative px-3 pt-4 pb-2 flex items-center justify-center overflow-hidden",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								"aria-hidden": "true",
								className: "pointer-events-none absolute inset-0 opacity-20",
								style: { background: `radial-gradient(ellipse 68% 60% at 50% 50%, ${ambientGlowColor}66 0%, transparent 72%)` }
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "relative z-10 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RetroScreenPreview, {
									design,
									frameRef: viewport.width < 1024 ? frameRef : void 0,
									screenRef: viewport.width < 1024 ? screenRef : void 0,
									visualScale
								})
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "px-3 py-2 flex items-center justify-between gap-2 text-[11px] border-t border-white/[0.06] bg-[#0B0B0F]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0 flex items-center gap-2 text-neutral-400 tabular-nums",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "truncate font-medium text-neutral-200",
									children: design.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "shrink-0",
									children: [
										design.effects.screenWidth,
										"×",
										design.effects.screenHeight
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-1.5 shrink-0",
								children: [
									saveToast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-amber-300 text-[10px] truncate max-w-[110px]",
										children: saveToast
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => handleSaveDesign(design.name),
										"aria-label": "Quick save",
										className: "inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/10 text-neutral-200 bg-white/[0.03]",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "w-3 h-3 text-[#FF9900]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setMobilePreviewVisible((v) => !v),
										className: "inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/10 text-neutral-200 bg-white/[0.03]",
										children: mobilePreviewVisible ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "w-3 h-3" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Hide" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "w-3 h-3" })
										] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "w-3 h-3 text-[#FF9900]" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Preview" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3 h-3" })
										] })
									})
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "sticky top-0 z-20 flex items-center gap-1.5 px-2.5 py-2 bg-[#101014]/95 backdrop-blur-md border-b border-white/[0.08] overflow-x-auto no-scrollbar",
						children: mobileTabs.map((t) => {
							const Icon = t.icon;
							const active = mobileTab === t.id;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setMobileTab((prev) => prev === t.id ? null : t.id),
								className: `min-h-[42px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium shrink-0 whitespace-nowrap transition-all ${active ? "bg-[#FF9900] text-black font-semibold shadow-[0_0_16px_rgba(255,153,0,0.22)]" : "text-neutral-300 bg-white/[0.04] border border-white/[0.06]"}`,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.label })]
							}, t.id);
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "bg-[#111115] px-4 py-5 pb-28 min-h-[380px]",
						children: mobileTab === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "py-10 text-center space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-neutral-400",
								children: "Editor panel collapsed for a distraction-free preview."
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setMobileTab("text"),
								className: "px-4 py-2.5 rounded-lg bg-[#FF9900] text-black text-xs font-semibold min-h-[44px]",
								children: "Open Text Editor"
							})]
						}) : mobileTab === "presets" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PresetGallery, {
							activeName: design.name,
							onSelectTemplate: (tpl) => {
								handleSelectTemplate(tpl);
								setMobilePreviewVisible(true);
							}
						}) : mobileTab === "layers" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayerManager, {
							design,
							onToggleLayer: handleToggleLayer,
							onJumpToTab: (tab) => setMobileTab(tab)
						}) : mobileTab === "export" ? renderExportPanel() : renderLeftContent(mobileTab)
					})
				]
			}),
			fullscreenPreview && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				role: "dialog",
				"aria-modal": "true",
				"aria-label": "Full-screen retro SMS preview",
				className: "fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "absolute top-4 right-4 flex items-center gap-2 z-10",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => void handleExport(),
							disabled: exporting,
							className: "inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-lg bg-[#FF9900] text-black text-xs font-semibold",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Download" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": "Close full-screen preview",
							onClick: () => setFullscreenPreview(false),
							className: "min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-lg bg-neutral-900 border border-white/15 text-white",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minimize2, { className: "w-4 h-4" })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RetroScreenPreview, {
						design,
						visualScale: fullscreenScale
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-5 text-xs text-neutral-500",
						children: "FAIZA Retro SMS Studio · Developed by Faisal Ahmed"
					})
				]
			}),
			(exportMessage || exportError) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				role: "status",
				"aria-live": "polite",
				className: `fixed top-16 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] sm:max-w-md px-3.5 py-2.5 rounded-xl border shadow-2xl backdrop-blur-md flex items-center gap-2.5 text-xs font-medium ${exportError ? "bg-rose-950/95 border-rose-500/40 text-rose-100" : "bg-emerald-950/95 border-emerald-500/40 text-emerald-100"}`,
				children: [
					exportError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-4 h-4 shrink-0 text-rose-300" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 shrink-0 text-emerald-300" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "min-w-0 break-words",
						children: exportError || exportMessage
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": "Dismiss notification",
						onClick: () => {
							setExportError(null);
							setExportMessage(null);
						},
						className: "shrink-0 p-1 rounded-md hover:bg-white/10 text-current",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-3.5 h-3.5" })
					})
				]
			}),
			exportedResult && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "dialog",
				"aria-modal": "true",
				"aria-label": "Save or share exported image",
				onClick: closeExportModal,
				className: "fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					onClick: (e) => e.stopPropagation(),
					className: "w-full max-w-md rounded-2xl bg-[#121216] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm font-semibold text-white truncate",
								children: "Image Ready to Save"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-neutral-400 tabular-nums truncate",
								children: [
									exportedResult.width,
									"×",
									exportedResult.height,
									"px ·",
									" ",
									formatFileSize(exportedResult.byteSize),
									" ·",
									" ",
									exportedResult.mimeType === "image/jpeg" ? "JPG" : "PNG"
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": "Close save dialog",
							onClick: closeExportModal,
							className: "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-neutral-200 shrink-0",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-4 flex-1 min-h-0 overflow-y-auto flex flex-col items-center gap-3.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-full rounded-xl bg-black/80 border border-white/10 p-2.5 flex items-center justify-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: exportedResult.previewUrl,
									alt: exportedResult.filename,
									className: "max-h-[46vh] w-auto max-w-full rounded-lg object-contain select-auto"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "w-full text-center space-y-1",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] font-mono text-neutral-300 break-all",
										children: exportedResult.filename
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[11px] text-neutral-400 leading-relaxed",
										children: [
											"On phone: tap ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-amber-300 font-medium",
												children: "Share / Save"
											}),
											" to save to Gallery, or long-press the image above →",
											" ",
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-neutral-200",
												children: "Download image"
											}),
											"."
										]
									}),
									exportedResult.method === "canvas" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[10px] text-amber-300/80",
										children: "Rendered with compatibility canvas mode for reliable device saving."
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1",
								children: [canShareImageFiles(exportedResult.mimeType) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: sharingExport,
									onClick: () => void handleShareExport(),
									className: "w-full min-h-[44px] px-4 rounded-xl bg-[#FF9900] hover:bg-[#FFA726] text-black text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sharingExport ? "Opening..." : "Share / Save" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: handleDownloadAgain,
									className: `w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 ${canShareImageFiles(exportedResult.mimeType) ? "bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white" : "sm:col-span-2 bg-[#FF9900] hover:bg-[#FFA726] text-black"}`,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Download File" })]
								})]
							})
						]
					})]
				})
			})
		]
	});
};
export { RetroSmsStudioPage };
