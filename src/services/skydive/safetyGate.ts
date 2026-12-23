/*
 * Open Skydive 4-Layer Safety Gate (TypeScript Port)
 *
 * Adapted from Open Skydive (https://github.com/Anil-matcha/open-skydive), MIT License:
 * Copyright (c) 2026 Freefall contributors (original work, https://github.com/walidboulanouar/freefall)
 * Copyright (c) 2026 Open Skydive contributors
 * See OPEN_SKYDIVE_LICENSE.txt in this directory for the full license text.
 */

import type {
  SkydiveCommand,
  SkydiveElement,
  SkydiveMode,
  SkydivePlatform,
  SkydiveSafetyVerdict,
} from '../../types/skydive.ts';
import {
  CHECK_VERBS,
  CONFIRM_EVERY_ACTION_VERBS,
  GUIDE_VERBS,
  TEXT_VERBS,
} from './commands.ts';

const DENY_TEXT =
  /(rm\s+-[a-z]*r[a-z]*f|rm\s+-[a-z]*f[a-z]*r|\bsudo\b|\bmkfs\b|\bdd\s+if=|:\(\)\s*\{|curl[^|]*\|\s*(ba|z)?sh|wget[^|]*\|\s*(ba|z)?sh|\bdiskutil\s+erase|csrutil\s+disable)/i;

const WINDOWS_DENY_TEXT =
  /(?:^|[;&|({'\r\n"]|\b(?:cmd|powershell|pwsh)(?:\.exe)?\s+(?:[/-]\w+\s+)*)\s*@?(?:(?:[a-z]:)?[\\/\w.-]*[\\/])?(?:(?:del|erase|rd|rmdir|deltree|diskpart|shutdown|taskkill|bcdedit|cipher\s+\/w|remove-item|clear-disk|initialize-disk|format-volume|remove-partition|remove-volume|stop-computer|restart-computer|stop-process|invoke-expression|iex)(?:\.exe)?(?=[\s/;"']|$)|format(?:\.com|\.exe)?\s+(?:[a-z]:|\/)|sc(?:\.exe)?\s+delete\b|reg(?:\.exe)?\s+(?:delete|import|restore)\b|vssadmin(?:\.exe)?\s+delete\b|(?:powershell|pwsh)(?:\.exe)?\s+(?:-\w+\s+)*-e(?:nc(?:odedcommand)?)?\s)/i;

const RISKY_TEXT_WORDS =
  /\b(delete|remove|send|submit|pay|purchase|transfer|buy|checkout|confirm|wire|password|secret|token|api[_\s-]?key|drop\s+table)\b/i;

const SAFE_KEYS = new Set([
  'up',
  'down',
  'left',
  'right',
  'tab',
  'escape',
  'pageup',
  'pagedown',
  'home',
  'end',
  'space',
]);

const MACOS_CONFIRM_COMBOS = [
  ['cmd', 'delete'],
  ['cmd', 'shift', 'delete'],
  ['cmd', 'option', 'delete'],
];

const WINDOWS_CONFIRM_COMBOS = [['shift', 'forwarddelete'], ['shift', 'delete']];

const MACOS_SAFE_COMBOS = [
  ['cmd', 'l'],
  ['cmd', 't'],
  ['cmd', 'f'],
  ['cmd', 'c'],
  ['cmd', 'a'],
  ['cmd', 'z'],
  ['cmd', 'space'],
  ['cmd', 'tab'],
  ['cmd', 'shift', 't'],
  ['cmd', 'r'],
  ['cmd', '['],
  ['cmd', ']'],
  ['cmd', '='],
  ['cmd', '+'],
  ['cmd', '-'],
  ['shift', 'tab'],
  ['cmd', 'shift', 'tab'],
  ['control', 'tab'],
  ['control', 'shift', 'tab'],
];

const WINDOWS_SAFE_COMBOS = [
  ['control', 'l'],
  ['control', 't'],
  ['control', 'f'],
  ['control', 'c'],
  ['control', 'a'],
  ['control', 'z'],
  ['control', 'r'],
  ['control', 'tab'],
  ['control', '='],
  ['control', '+'],
  ['control', '-'],
  ['shift', 'tab'],
  ['option', 'tab'],
  ['control', 'shift', 'tab'],
  ['control', 'shift', 't'],
];

const SECRET_FIELD_WORDS = /\b(password|passcode|pin|otp|cvv|card\s*number|ssn|secret\s*key)\b/i;

export function normalizeForDeny(text: string): string {
  const withoutIfs = text.replace(/\$\{IFS\}|\$IFS/g, ' ');
  return withoutIfs.replace(/\\(?=[A-Za-z0-9])/g, '');
}

function comboMatches(keyCombo: string, pattern: string[]): boolean {
  const set = new Set(keyCombo.toLowerCase().split('+').filter(Boolean));
  if (set.size !== pattern.length) return false;
  return pattern.every((item) => set.has(item));
}

function findElementAtPoint(
  x: number | undefined,
  y: number | undefined,
  elements: SkydiveElement[]
): SkydiveElement | undefined {
  if (x === undefined || y === undefined) return undefined;
  return elements.find((el) => {
    if (el.x === undefined || el.y === undefined || el.w === undefined || el.h === undefined) {
      return false;
    }
    return x >= el.x && x <= el.x + el.w && y >= el.y && y <= el.y + el.h;
  });
}

function findTargetElement(cmd: SkydiveCommand, elements: SkydiveElement[]): SkydiveElement | undefined {
  if (cmd.args.elementId !== undefined) {
    return elements.find((el) => el.id === cmd.args.elementId);
  }
  return findElementAtPoint(cmd.args.x, cmd.args.y, elements);
}

export interface SafetyEvaluationOptions {
  mode: SkydiveMode;
  platform: SkydivePlatform;
  confirmations: boolean;
  confirmEveryAction: boolean;
  elements?: SkydiveElement[];
}

export function evaluateSkydiveSafety(
  cmd: SkydiveCommand,
  options: SafetyEvaluationOptions
): SkydiveSafetyVerdict {
  const elements = options.elements || [];
  const targetElement = findTargetElement(cmd, elements);

  // Layer 0: Password / secure fields are NEVER read, clicked, typed into, or drawn over.
  if (targetElement && (targetElement.secure || SECRET_FIELD_WORDS.test(targetElement.name || ''))) {
    return {
      action: 'deny',
      reason: 'Blocked: password and secure credential fields are strictly protected.',
      risk: 1,
      rule: 'secure_field_block',
      dryRunLabel: 'blocked',
    };
  }

  // Layer 0b: Guide mode strictly forbids every mutating / input-posting verb.
  if (options.mode === 'guide' && !GUIDE_VERBS.has(cmd.verb)) {
    return {
      action: 'deny',
      reason: `Guide mode refuses "${cmd.verb}" because it would post input or modify the desktop.`,
      risk: 0.7,
      rule: 'guide_mode_allowlist',
      dryRunLabel: 'blocked',
    };
  }

  // Layer 1: Hard-deny destructive shell commands (with obfuscation normalization).
  if (TEXT_VERBS.has(cmd.verb) || cmd.verb === 'open') {
    const rawText = cmd.args.text || '';
    const normalized = normalizeForDeny(rawText);
    if (DENY_TEXT.test(normalized) || (options.platform === 'windows' && WINDOWS_DENY_TEXT.test(normalized))) {
      return {
        action: 'deny',
        reason: 'Blocked destructive or privileged command pattern.',
        risk: 1,
        rule: 'hard_deny_shell',
        dryRunLabel: 'blocked',
      };
    }
    // Check cross-platform dangerous patterns even when OS is macOS/linux
    if (WINDOWS_DENY_TEXT.test(normalized)) {
      return {
        action: 'deny',
        reason: 'Blocked destructive system command pattern.',
        risk: 1,
        rule: 'hard_deny_windows_shell',
        dryRunLabel: 'blocked',
      };
    }
  }

  // Layer 2: Safe navigation / clipboard / release controls stay allowed unless confirmEveryAction is on.
  if (cmd.verb === 'release') {
    return {
      action: 'allow',
      reason: 'Releasing held keys is always allowed for safety.',
      risk: 0,
      rule: 'safe_release',
    };
  }

  if (options.confirmEveryAction && CONFIRM_EVERY_ACTION_VERBS.has(cmd.verb)) {
    return {
      action: 'confirm',
      reason: 'Confirm-every-action policy is enabled.',
      risk: 0.5,
      rule: 'confirm_every_action',
      dryRunLabel: 'would ask',
    };
  }

  if (cmd.verb === 'press' && cmd.args.key) {
    const key = cmd.args.key;
    const confirmCombos =
      options.platform === 'windows' ? WINDOWS_CONFIRM_COMBOS : MACOS_CONFIRM_COMBOS;
    if (confirmCombos.some((pattern) => comboMatches(key, pattern))) {
      return finalizeConfirm(
        options.confirmations,
        `Key combo "${key}" can permanently delete items.`,
        0.92,
        'always_confirm_combo',
        options.mode
      );
    }

    if (SAFE_KEYS.has(key)) {
      return { action: 'allow', reason: `Safe navigation key "${key}".`, risk: 0.05, rule: 'safe_key' };
    }

    const safeCombos =
      options.platform === 'macos' ? MACOS_SAFE_COMBOS : WINDOWS_SAFE_COMBOS;
    if (safeCombos.some((pattern) => comboMatches(key, pattern))) {
      return {
        action: 'allow',
        reason: `Safe shortcut "${key}".`,
        risk: 0.08,
        rule: 'safe_combo',
      };
    }
  }

  // Layer 2b: Newline inside typed text can submit forms or send messages immediately.
  if (TEXT_VERBS.has(cmd.verb) && (cmd.args.text || '').includes('\n')) {
    return finalizeConfirm(
      options.confirmations,
      'Typed text contains a newline which may submit a form or send a message.',
      0.8,
      'always_confirm_newline',
      options.mode
    );
  }

  // Layer 3: Risky target element floor (Send, Delete, Submit, Pay, Transfer, Confirm, etc.)
  if (targetElement && CHECK_VERBS.has(cmd.verb)) {
    if (RISKY_TEXT_WORDS.test(targetElement.name || '')) {
      return finalizeConfirm(
        options.confirmations,
        `Target "${targetElement.name}" performs a sensitive or irreversible action.`,
        0.88,
        'risky_element_floor',
        options.mode
      );
    }
  }

  // Layer 4: Heuristic check on typed / opened / closed text for sensitive operations.
  if (cmd.verb === 'close') {
    return finalizeConfirm(
      options.confirmations,
      `Closing "${cmd.args.text || 'window'}" may discard unsaved work.`,
      0.62,
      'close_window_confirm',
      options.mode
    );
  }

  if (TEXT_VERBS.has(cmd.verb) && RISKY_TEXT_WORDS.test(cmd.args.text || '')) {
    return finalizeConfirm(
      options.confirmations,
      'Text references a sensitive action (payment, credentials, deletion, or message sending).',
      0.75,
      'risky_text_heuristic',
      options.mode
    );
  }

  if (!CHECK_VERBS.has(cmd.verb)) {
    return { action: 'allow', reason: 'Non-destructive observation or annotation step.', risk: 0.02, rule: 'non_mutating' };
  }

  return {
    action: 'allow',
    reason: 'Passed Open Skydive Safety Gate checks.',
    risk: 0.15,
    rule: 'default_allow',
    dryRunLabel: options.mode === 'dry-run' ? 'simulated' : undefined,
  };
}

function finalizeConfirm(
  confirmationsEnabled: boolean,
  reason: string,
  risk: number,
  rule: string,
  mode: SkydiveMode
): SkydiveSafetyVerdict {
  if (!confirmationsEnabled) {
    return {
      action: 'allow',
      reason: `${reason} (Auto-allowed because risk confirmations are turned off.)`,
      risk,
      rule: `${rule}_override`,
      dryRunLabel: mode === 'dry-run' ? 'simulated' : undefined,
    };
  }
  return {
    action: 'confirm',
    reason,
    risk,
    rule,
    dryRunLabel: mode === 'dry-run' ? 'would ask' : undefined,
  };
}
