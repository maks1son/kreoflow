import { describe, expect, it, vi } from "vitest";
import {
  ProductImageError,
  buildProductVideoPrompt,
  createPuterVideo,
  getPuterErrorText,
  type AdVideoDraft,
  type PuterVideoClient,
} from "./puter";

const draft: AdVideoDraft = {
  projectName: "Запуск Nova One",
  productName: "Nova One",
  productUrl: "https://example.com/nova",
  audience: "Владельцы небольших брендов, которым нужен быстрый рекламный контент",
  offer: "Один спокойный экран помогает быстрее завершать важное",
  script:
    "Покажи продукт крупным планом, затем мягко приблизь камеру и закончи чистым героическим кадром.",
  callToAction: "Попробовать Nova One",
  goal: "sales",
  format: "9:16",
  duration: "5",
  presenter: "product",
  style: "editorial",
  language: "ru-RU",
};

function makeClient() {
  const client: PuterVideoClient = {
    auth: {
      isSignedIn: vi.fn(() => false),
      signIn: vi.fn().mockResolvedValue({ username: "max" }),
    },
    fs: {
      write: vi.fn().mockResolvedValue({ path: "uploaded" }),
      getReadURL: vi
        .fn()
        .mockResolvedValueOnce("https://files.example.com/input.png")
        .mockResolvedValueOnce("https://files.example.com/output.mp4"),
    },
    ai: {
      txt2vid: vi.fn().mockResolvedValue({ src: "blob:preview" }),
    },
  };

  return client;
}

describe("Puter/Wan video adapter", () => {
  it("normalizes SDK error objects for actionable interface feedback", () => {
    expect(
      getPuterErrorText({
        error: "auth_window_closed",
        msg: "Authentication window was closed",
      }),
    ).toBe("auth_window_closed Authentication window was closed");
  });

  it("uploads the real product image and generates a private Wan image-to-video shot", async () => {
    const client = makeClient();
    const image = new File(["product-image"], "Nova One hero.png", {
      type: "image/png",
    });

    await expect(
      createPuterVideo(draft, image, {
        client,
        idFactory: () => "video-123",
      }),
    ).resolves.toEqual({
      id: "video-123",
      status: "complete",
      provider: "puter",
      videoUrl: "https://files.example.com/output.mp4",
      outputPath: "kreoflow/videos/video-123.mp4",
      durationSeconds: 5,
    });

    expect(client.fs.write).toHaveBeenCalledWith(
      "kreoflow/inputs/video-123-nova-one-hero.png",
      image,
      {
        createMissingParents: true,
        overwrite: true,
      },
    );
    expect(client.auth?.signIn).toHaveBeenCalledWith({
      attempt_temp_user_creation: true,
    });
    expect(vi.mocked(client.auth!.signIn).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(client.fs.write).mock.invocationCallOrder[0],
    );
    expect(client.fs.getReadURL).toHaveBeenNthCalledWith(
      1,
      "kreoflow/inputs/video-123-nova-one-hero.png",
      "24h",
    );
    expect(client.ai.txt2vid).toHaveBeenCalledWith(
      expect.stringContaining("Nova One"),
      {
        model: "wan-ai/wan2.2-i2v-a14b",
        image_url: "https://files.example.com/input.png",
        puter_output_path: "kreoflow/videos/video-123.mp4",
      },
    );
    expect(client.fs.getReadURL).toHaveBeenNthCalledWith(
      2,
      "kreoflow/videos/video-123.mp4",
      "24h",
    );
  });

  it("uses the complete brief as visual direction without asking the model to render text", () => {
    const prompt = buildProductVideoPrompt(draft);

    expect(prompt).toContain(draft.productName);
    expect(prompt).toContain(draft.audience);
    expect(prompt).toContain(draft.offer);
    expect(prompt).toContain(draft.script);
    expect(prompt).toContain(draft.callToAction);
    expect(prompt).toContain("vertical 9:16");
    expect(prompt).toContain("Do not add text");
  });

  it.each([
    [
      new File(["not-an-image"], "brief.pdf", { type: "application/pdf" }),
      "Upload a PNG, JPG or WebP product image.",
    ],
    [
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.png", {
        type: "image/png",
      }),
      "Product image must be 10 MB or smaller.",
    ],
  ])("rejects an invalid product file before any cloud call", async (image, message) => {
    const client = makeClient();
    const generation = createPuterVideo(draft, image, {
      client,
      idFactory: () => "video-123",
    });

    await expect(generation).rejects.toBeInstanceOf(ProductImageError);
    await expect(generation).rejects.toThrow(message);

    expect(client.fs.write).not.toHaveBeenCalled();
    expect(client.ai.txt2vid).not.toHaveBeenCalled();
  });
});
