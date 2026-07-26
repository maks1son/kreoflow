import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/components/auth/protected-route", () => ({
  ProtectedRoute: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { email: "max@example.com" },
    signOut: vi.fn(),
  }),
}));

describe("video studio", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("closes contextual hints as the four required steps are completed", async () => {
    const user = userEvent.setup();
    const { default: StudioPage } = await import("./page");
    const { container } = render(<StudioPage />);

    await screen.findByRole("heading", { name: "Собери рекламный ролик." });
    expect(container.querySelectorAll(".studio-hint")).toHaveLength(4);

    await user.type(screen.getByLabelText("Название продукта"), "NOVA ONE");
    await waitFor(() => {
      expect(container.querySelectorAll(".studio-hint")).toHaveLength(3);
    });

    await user.type(
      screen.getByLabelText("Кому показываем ролик"),
      "Предпринимателям, которым нужен ясный фокус",
    );
    await user.type(
      screen.getByLabelText("Что обещаем зрителю"),
      "Один спокойный экран помогает быстрее завершать важное",
    );
    await user.type(
      screen.getByLabelText(/Текст ролика/),
      "Каждый день внимание распадается на десятки вкладок. NOVA ONE собирает задачи и следующий шаг в одном спокойном пространстве.",
    );
    await user.type(
      screen.getByLabelText("Призыв к действию"),
      "Попробовать NOVA ONE",
    );

    await waitFor(() => {
      expect(container.querySelectorAll(".studio-hint")).toHaveLength(0);
      expect(container.querySelectorAll(".studio-checklist li.is-complete")).toHaveLength(4);
    });

    await user.click(
      screen.getByRole("button", { name: "Подготовить проект" }),
    );
    expect(
      await screen.findByText(/Проект сохранён и готов к производству/),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/Synthesia|SYNTX/i);
  }, 15_000);

  it("allows a visible hint to be dismissed manually", async () => {
    const user = userEvent.setup();
    const { default: StudioPage } = await import("./page");
    const { container } = render(<StudioPage />);

    await screen.findByRole("heading", { name: "Собери рекламный ролик." });
    await user.click(screen.getAllByRole("button", { name: "Закрыть подсказку" })[0]);

    expect(container.querySelectorAll(".studio-hint")).toHaveLength(3);
    expect(
      screen.getByRole("button", { name: "Показать закрытые подсказки" }),
    ).toBeVisible();
  });
});
