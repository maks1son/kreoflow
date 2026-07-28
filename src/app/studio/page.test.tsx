import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createPuterVideoMock = vi.hoisted(() => vi.fn());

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

vi.mock("@/lib/video-engine/puter", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/video-engine/puter")>();

  return {
    ...actual,
    createPuterVideo: createPuterVideoMock,
    preloadPuterVideoClient: vi.fn().mockResolvedValue(undefined),
  };
});

describe("video studio", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.assign(URL, {
      createObjectURL: vi.fn(() => "blob:product-preview"),
      revokeObjectURL: vi.fn(),
    });
    createPuterVideoMock.mockReset();
    createPuterVideoMock.mockResolvedValue({
      id: "video-123",
      status: "complete",
      provider: "puter",
      videoUrl: "https://files.example.com/output.mp4",
      outputPath: "kreoflow/videos/video-123.mp4",
      durationSeconds: 5,
    });
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
    vi.restoreAllMocks();
  });

  it("turns the completed brief and product photo into a playable video", async () => {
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
      "Брендам для быстрой рекламы",
    );
    await user.type(
      screen.getByLabelText("Что обещаем зрителю"),
      "Реклама за несколько минут",
    );
    await user.type(
      screen.getByLabelText(/Сценарий кадра/),
      "Камера плавно приближается к продукту.",
    );
    await user.type(
      screen.getByLabelText("Призыв к действию"),
      "Попробовать",
    );

    await waitFor(() => {
      expect(container.querySelectorAll(".studio-hint")).toHaveLength(0);
      expect(container.querySelectorAll(".studio-checklist li.is-complete")).toHaveLength(4);
    });

    const productImage = new File(["product"], "nova.png", {
      type: "image/png",
    });
    const fileInput = container.querySelector<HTMLInputElement>(
      'input[type="file"]',
    );
    expect(fileInput).not.toBeNull();
    await user.upload(fileInput!, productImage);

    await user.click(
      screen.getByRole("button", { name: "Запустить генерацию" }),
    );
    await waitFor(() => {
      expect(createPuterVideoMock).toHaveBeenCalledWith(
        expect.objectContaining({ productName: "NOVA ONE", duration: "5" }),
        productImage,
      );
    });
    expect(
      await screen.findByText(
        "Видео готово. Посмотри результат и скачай MP4 справа.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Сгенерированное видео"),
    ).toHaveAttribute("src", "https://files.example.com/output.mp4");
    expect(document.body).not.toHaveTextContent(/Synthesia|SYNTX|Puter|Wan/i);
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
