import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SynthesiaConfigurationError,
  buildSynthesiaRequest,
  createSynthesiaVideo,
} from "./synthesia";

const draft = {
  projectName: "Запуск Nova One",
  productName: "Nova One",
  productUrl: "https://example.com/nova",
  audience: "Люди, которые ценят спокойную продуктивность",
  offer: "Новый персональный AI-помощник",
  script: "Один экран. Один фокус. Больше сделанного.",
  callToAction: "Попробовать Nova One",
  goal: "sales",
  format: "9:16",
  duration: "30",
  presenter: "avatar",
  style: "editorial",
  language: "ru-RU",
} as const;

describe("Synthesia video engine", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("maps the KreoFlow draft to a private Synthesia template request", () => {
    expect(buildSynthesiaRequest(draft)).toMatchObject({
      provider: "synthesia",
      title: "Запуск Nova One",
      aspectRatio: "9:16",
      visibility: "private",
      test: true,
      templateData: {
        product_name: "Nova One",
        duration_seconds: "30",
        language: "ru-RU",
      },
    });
  });

  it("never calls Synthesia directly when the protected proxy is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SYNTHESIA_PROXY_URL", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await expect(createSynthesiaVideo(draft)).rejects.toBeInstanceOf(
      SynthesiaConfigurationError,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("submits through the configured protected proxy", async () => {
    vi.stubEnv("NEXT_PUBLIC_SYNTHESIA_PROXY_URL", "https://video.example.com/jobs");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "video-123", status: "queued" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    await expect(createSynthesiaVideo(draft)).resolves.toEqual({
      id: "video-123",
      status: "queued",
      provider: "synthesia",
    });
  });
});
