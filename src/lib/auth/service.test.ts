import { describe, expect, it, vi } from "vitest";
import { createAuthService } from "./service";

describe("auth service", () => {
  it("requests an email login link that returns to KreoFlow", async () => {
    const signInWithOtp = vi.fn().mockResolvedValue({ error: null });
    const service = createAuthService({
      auth: { signInWithOtp, verifyOtp: vi.fn(), signOut: vi.fn() },
    });

    await service.requestEmailCode(
      "max@example.com",
      "https://maks1son.github.io/kreoflow/studio",
    );

    expect(signInWithOtp).toHaveBeenCalledWith({
      email: "max@example.com",
      options: {
        shouldCreateUser: true,
        emailRedirectTo: "https://maks1son.github.io/kreoflow/studio",
      },
    });
  });

  it("retries one transient network interruption", async () => {
    const signInWithOtp = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ error: null });
    const service = createAuthService({
      auth: { signInWithOtp, verifyOtp: vi.fn(), signOut: vi.fn() },
    });

    await service.requestEmailCode("max@example.com");

    expect(signInWithOtp).toHaveBeenCalledTimes(2);
  });

  it("does not retry a provider validation failure", async () => {
    const providerError = { status: 400, message: "Email address is invalid" };
    const signInWithOtp = vi.fn().mockResolvedValue({ error: providerError });
    const service = createAuthService({
      auth: { signInWithOtp, verifyOtp: vi.fn(), signOut: vi.fn() },
    });

    await expect(service.requestEmailCode("bad@example.com")).rejects.toBe(
      providerError,
    );
    expect(signInWithOtp).toHaveBeenCalledTimes(1);
  });

  it("verifies an email token and forwards provider failures", async () => {
    const providerError = new Error("invalid token");
    const verifyOtp = vi.fn().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: providerError });
    const service = createAuthService({
      auth: { signInWithOtp: vi.fn(), verifyOtp, signOut: vi.fn() },
    });

    await service.verifyEmailCode("max@example.com", "123456");
    expect(verifyOtp).toHaveBeenCalledWith({ email: "max@example.com", token: "123456", type: "email" });
    await expect(service.verifyEmailCode("max@example.com", "654321")).rejects.toBe(providerError);
  });
});
