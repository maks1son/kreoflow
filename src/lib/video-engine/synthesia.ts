export const SYNTHESIA_ENGINE = {
  id: "synthesia",
  name: "Synthesia",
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

export type SynthesiaJob = {
  id: string;
  status: "queued" | "in_progress" | "complete" | "error";
  provider: "synthesia";
};

export class SynthesiaConfigurationError extends Error {
  constructor() {
    super("Synthesia proxy is not configured");
    this.name = "SynthesiaConfigurationError";
  }
}

export function getSynthesiaProxyUrl() {
  return process.env.NEXT_PUBLIC_SYNTHESIA_PROXY_URL?.trim() || "";
}

export function isSynthesiaConnected() {
  return Boolean(getSynthesiaProxyUrl());
}

export function buildSynthesiaRequest(draft: AdVideoDraft) {
  return {
    provider: SYNTHESIA_ENGINE.id,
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

export async function createSynthesiaVideo(draft: AdVideoDraft): Promise<SynthesiaJob> {
  const proxyUrl = getSynthesiaProxyUrl();
  if (!proxyUrl) throw new SynthesiaConfigurationError();

  const response = await fetch(proxyUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(buildSynthesiaRequest(draft)),
  });

  if (!response.ok) {
    throw new Error(`Synthesia request failed with status ${response.status}`);
  }

  const result = (await response.json()) as Partial<SynthesiaJob>;
  if (!result.id) throw new Error("Synthesia response did not include a job id");

  return {
    id: result.id,
    status: result.status || "queued",
    provider: "synthesia",
  };
}
