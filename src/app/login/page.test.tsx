import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  capture: vi.fn(),
  auth: {
    configured: true,
    loading: false,
    user: null,
    requestEmailCode: vi.fn(),
    verifyEmailCode: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) =>
    createElement("img", { src: typeof src === "string" ? src : src.src, alt }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) =>
    createElement("a", { href }, children),
}));

vi.mock("../../../public/media/campaign/kreoflow-editorial-watch-still-life.webp", () => ({
  default: {
    src: "/kreoflow/media/campaign/kreoflow-editorial-watch-still-life.webp",
  },
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("@/lib/analytics", () => ({
  captureAnalyticsEvent: mocks.capture,
}));

describe("LoginPage assets", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.capture.mockReset();
    mocks.auth.requestEmailCode.mockReset();
    mocks.auth.verifyEmailCode.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("prefixes the proof image with the GitHub Pages base path", async () => {
    vi.stubEnv("GITHUB_PAGES", "true");
    const { default: LoginPage } = await import("./page");

    render(<LoginPage />);

    expect(screen.getByRole("img")).toHaveAttribute(
      "src",
      "/kreoflow/media/campaign/kreoflow-editorial-watch-still-life.webp",
    );
  });

  it("asks the visitor to follow the email link instead of entering a missing code", async () => {
    const user = userEvent.setup();
    mocks.auth.requestEmailCode.mockResolvedValue(undefined);
    const { default: LoginPage } = await import("./page");

    render(<LoginPage />);
    await user.type(screen.getByPlaceholderText("you@example.com"), "max@example.com");
    await user.click(screen.getByRole("button", { name: /Получить ссылку/i }));

    await waitFor(() => {
      expect(mocks.capture).toHaveBeenCalledWith("email_auth_started", {
        is_resend: false,
        return_to: "/",
      });
    });

    expect(mocks.auth.requestEmailCode).toHaveBeenCalledWith(
      "max@example.com",
      "http://localhost:3000/",
    );
    expect(screen.getByRole("heading", { name: "Открой письмо" })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("000000")).not.toBeInTheDocument();
    expect(JSON.stringify(mocks.capture.mock.calls)).not.toContain("max@example.com");
  });
});
