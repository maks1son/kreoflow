export const PUTER_VIDEO_MODEL = "wan-ai/wan2.2-i2v-a14b" as const;
export const PRODUCT_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

const PRODUCT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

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
  duration: "5";
  presenter: "avatar" | "voiceover" | "product";
  style: "editorial" | "clean" | "bold";
  language: "ru-RU" | "en-US";
};

type PuterVideoOptions = {
  model: typeof PUTER_VIDEO_MODEL;
  image_url: string;
  puter_output_path: string;
};

export type PuterVideoClient = {
  auth?: {
    isSignedIn(): boolean;
    signIn(options?: {
      attempt_temp_user_creation?: boolean;
    }): Promise<unknown>;
  };
  fs: {
    write(
      path: string,
      data: File,
      options: {
        createMissingParents: true;
        overwrite: true;
      },
    ): Promise<unknown>;
    getReadURL(path: string, expiresIn?: string | number): Promise<string>;
  };
  ai: {
    txt2vid(
      prompt: string,
      options: PuterVideoOptions,
    ): Promise<{ src: string }>;
  };
};

export type PuterVideoResult = {
  id: string;
  status: "complete";
  provider: "puter";
  videoUrl: string;
  outputPath: string;
  durationSeconds: 5;
};

export class ProductImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductImageError";
  }
}

export function getPuterErrorText(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (!error || typeof error !== "object") return "";

  const record = error as Record<string, unknown>;
  return ["code", "error", "message", "msg"]
    .map((key) => record[key])
    .filter(
      (value): value is string =>
        typeof value === "string" && value.trim().length > 0,
    )
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(" ");
}

type CreatePuterVideoOptions = {
  client?: PuterVideoClient;
  idFactory?: () => string;
};

const styleDirections: Record<AdVideoDraft["style"], string> = {
  editorial:
    "Premium editorial cinematography, natural light, restrained color, tactile materials, subtle film grain.",
  clean:
    "Minimal commercial cinematography, soft even light, clean background, precise product detail, calm motion.",
  bold:
    "Bold high-contrast advertising cinematography, energetic camera movement, vivid color, confident composition.",
};

const presenterDirections: Record<AdVideoDraft["presenter"], string> = {
  avatar:
    "A relatable creator may naturally present or reach for the product, while the uploaded product remains the visual hero.",
  voiceover:
    "Create product-led visuals designed to support a voiceover; do not show a talking presenter.",
  product:
    "Show only the product and its environment; no presenter or talking person.",
};

const formatDirections: Record<AdVideoDraft["format"], string> = {
  "9:16": "Compose for a vertical 9:16 social video.",
  "1:1": "Compose for a square 1:1 social video.",
  "16:9": "Compose for a horizontal 16:9 video.",
};

function cleanBriefValue(value: string, fallback: string) {
  const cleaned = value.trim().replace(/\s+/g, " ");
  return (cleaned || fallback).slice(0, 1_200);
}

export function buildProductVideoPrompt(draft: AdVideoDraft) {
  return [
    "Create one polished 5-second image-to-video product advertising shot.",
    `Product: ${cleanBriefValue(draft.productName, "the uploaded product")}.`,
    `Audience: ${cleanBriefValue(draft.audience, "prospective customers")}.`,
    `Main benefit: ${cleanBriefValue(draft.offer, "show the product value clearly")}.`,
    `Creative direction: ${cleanBriefValue(draft.script, "Use subtle, believable camera and product motion")}.`,
    `Call-to-action intent: ${cleanBriefValue(draft.callToAction, "invite the viewer to learn more")}.`,
    styleDirections[draft.style],
    presenterDirections[draft.presenter],
    formatDirections[draft.format],
    "Keep the uploaded product recognizable and physically consistent. Preserve its shape, branding, proportions, materials and colors.",
    "Use believable motion and a stable camera path. Avoid morphing, duplicated objects, warped packaging, extra fingers and sudden scene changes.",
    "Do not add text, captions, subtitles, watermarks or invented logos. The interface will add campaign copy separately.",
  ].join("\n");
}

export function validateProductImage(image: File) {
  if (!PRODUCT_IMAGE_TYPES.has(image.type)) {
    throw new ProductImageError("Upload a PNG, JPG or WebP product image.");
  }

  if (image.size > PRODUCT_IMAGE_MAX_BYTES) {
    throw new ProductImageError("Product image must be 10 MB or smaller.");
  }

  if (image.size === 0) {
    throw new ProductImageError("Product image is empty.");
  }
}

function normalizedImageName(image: File) {
  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = extensionByType[image.type];
  const withoutExtension = image.name.replace(/\.[^.]+$/, "");
  const base =
    withoutExtension
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "product-image";

  return `${base}.${extension}`;
}

function defaultIdFactory() {
  return globalThis.crypto?.randomUUID?.() || `video-${Date.now()}`;
}

let puterClientPromise: Promise<PuterVideoClient> | null = null;

async function loadPuterClient(): Promise<PuterVideoClient> {
  puterClientPromise ||= import("@heyputer/puter.js").then(
    ({ puter }) => puter as unknown as PuterVideoClient,
  );
  return puterClientPromise;
}

export function preloadPuterVideoClient() {
  return loadPuterClient();
}

export async function createPuterVideo(
  draft: AdVideoDraft,
  image: File,
  options: CreatePuterVideoOptions = {},
): Promise<PuterVideoResult> {
  validateProductImage(image);

  const id = (options.idFactory || defaultIdFactory)();
  const inputPath = `kreoflow/inputs/${id}-${normalizedImageName(image)}`;
  const outputPath = `kreoflow/videos/${id}.mp4`;
  const client = options.client || (await loadPuterClient());

  if (client.auth && !client.auth.isSignedIn()) {
    await client.auth.signIn({ attempt_temp_user_creation: true });
  }

  await client.fs.write(inputPath, image, {
    createMissingParents: true,
    overwrite: true,
  });
  const imageUrl = await client.fs.getReadURL(inputPath, "24h");

  await client.ai.txt2vid(buildProductVideoPrompt(draft), {
    model: PUTER_VIDEO_MODEL,
    image_url: imageUrl,
    puter_output_path: outputPath,
  });

  const videoUrl = await client.fs.getReadURL(outputPath, "24h");

  return {
    id,
    status: "complete",
    provider: "puter",
    videoUrl,
    outputPath,
    durationSeconds: 5,
  };
}
