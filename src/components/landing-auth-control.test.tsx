import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LandingAuthControl } from "./landing-auth-control";

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  auth: {
    configured: true,
    loading: false,
    user: null as { email?: string } | null,
  },
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ ...mocks.auth, signOut: mocks.signOut }),
}));

describe("LandingAuthControl", () => {
  afterEach(() => {
    cleanup();
    mocks.signOut.mockReset();
    mocks.auth.loading = false;
    mocks.auth.user = null;
  });

  it("offers login without leaving the landing automatically", () => {
    render(<LandingAuthControl />);

    expect(screen.getByRole("link", { name: "Войти" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("shows the signed-in email and allows sign out", async () => {
    const user = userEvent.setup();
    mocks.auth.user = { email: "max@example.com" };

    render(<LandingAuthControl />);

    expect(screen.getByText("max@example.com")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Выйти из аккаунта" }));
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
});
