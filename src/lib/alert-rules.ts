import type { AlertItem } from "./archidoc";

export interface AlertRules {
  delays: number[];
  channels: { app: boolean; email: boolean; sms: boolean };
}

export const DEFAULT_ALERT_RULES: AlertRules = {
  delays: [90, 60, 30, 7],
  channels: { app: true, email: true, sms: false },
};

export function normalizeAlertDelays(value: unknown): number[] {
  if (!Array.isArray(value)) return DEFAULT_ALERT_RULES.delays;
  const delays = [...new Set(value.filter((day): day is number => Number.isInteger(day) && day > 0 && day <= 365))].sort((a, b) => b - a);
  return delays.length > 0 ? delays : DEFAULT_ALERT_RULES.delays;
}

export function loadAlertRules(): AlertRules {
  try {
    const saved = JSON.parse(localStorage.getItem("archidoc-alert-rules") ?? "null") as Partial<AlertRules> | null;
    if (!saved || typeof saved !== "object") return DEFAULT_ALERT_RULES;
    return {
      delays: normalizeAlertDelays(saved.delays),
      channels: {
        app: typeof saved.channels?.app === "boolean" ? saved.channels.app : DEFAULT_ALERT_RULES.channels.app,
        email: typeof saved.channels?.email === "boolean" ? saved.channels.email : DEFAULT_ALERT_RULES.channels.email,
        sms: typeof saved.channels?.sms === "boolean" ? saved.channels.sms : DEFAULT_ALERT_RULES.channels.sms,
      },
    };
  } catch {
    return DEFAULT_ALERT_RULES;
  }
}

export function alertChannels(rules: AlertRules): AlertItem["channels"] {
  const channels: AlertItem["channels"] = [];
  if (rules.channels.app) channels.push("Application");
  if (rules.channels.email) channels.push("E-mail");
  if (rules.channels.sms) channels.push("SMS");
  return channels;
}
