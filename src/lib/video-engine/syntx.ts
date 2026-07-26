export const SYNTX_ENGINE = {
  id: "syntx",
  name: "SYNTX",
  mode: "template",
} as const;

export type AdVideoDraft = {
  projectName: string;
  productName: string;
  productUrl: string;
  audience: string;
  offer: string;
  script: string;
  callToAction: string;
  goal: "sales" | "leads" | "awareness";
  format: "9:16" | "1:1" | "16:9";
  duration: "15" | "30" | "45";
  presenter: "avatar" | "voiceover" | "product";
  style: "editorial" | "clean" | "bold";
  language: "ru-RU" | "en-US";
};

export type SyntxJob = {
  id: string;
  status: "queued" | "in_progress" | "complete" | "error";
  provider: "syntx";
};

export class SyntxConfigurationError extends Error {
  constructor() {
    super("Production proxy is not configured");
    this.name = "SyntxConfigurationError";
  }
}

export function getSyntxProxyUrl() {
  return process.env.NEXT_PUBLIC_SYNTX_PROXY_URL?.trim() || "";
}

export function isSyntxConnected() {
  return Boolean(getSyntxProxyUrl());
}

export function buildSyntxRequest(draft: AdVideoDraft) {
  return {
    provider: SYNTX_ENGINE.id,
    title: draft.projectName.trim() || `${draft.productName.trim()} — рекламный ролик`,
    aspectRatio: draft.format,
    visibility: "private",
    test: true,
    templateData: {
      product_name: draft.productName.trim(),
      product_url: draft.productUrl.trim(),
      audience: draft.audience.trim(),
      offer: draft.offer.trim(),
      script: draft.script.trim(),
      call_to_action: draft.callToAction.trim(),
      goal: draft.goal,
      duration_seconds: draft.duration,
      presenter_mode: draft.presenter,
      visual_style: draft.style,
      language: draft.language,
    },
  };
}

export async function createSyntxVideo(draft: AdVideoDraft): Promise<SyntxJob> {
  const proxyUrl = getSyntxProxyUrl();
  if (!proxyUrl) throw new SyntxConfigurationError();

  const response = await fetch(proxyUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(buildSyntxRequest(draft)),
  });

  if (!response.ok) {
    throw new Error(`Production request failed with status ${response.status}`);
  }

  const result = (await response.json()) as Partial<SyntxJob>;
  if (!result.id) throw new Error("Production response did not include a job id");

  return {
    id: result.id,
    status: result.status || "queued",
    provider: "syntx",
  };
}
