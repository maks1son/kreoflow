import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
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

vi.mock("@/components/landing-auth-control", () => ({
  LandingAuthControl: () => <a href="/login">Войти</a>,
}));

describe("KreoFlow landing", () => {
  afterEach(() => cleanup());

  it("opens the private creation workspace only from a landing CTA", () => {
    render(<Home />);

    expect(screen.getByRole("link", { name: /Показать продукт/i })).toHaveAttribute(
      "href",
      "/studio",
    );
    expect(screen.getByRole("link", { name: /Начать проект/i })).toHaveAttribute(
      "href",
      "/studio",
    );
  });
});
