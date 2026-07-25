type AuthErrorLike = {
  message?: string;
  status?: number;
  code?: string;
};

export function mapAuthError(error: unknown) {
  const candidate = (error || {}) as AuthErrorLike;
  const message = candidate.message?.toLowerCase() || "";

  if (candidate.status === 429 || message.includes("rate limit")) {
    return "Слишком много попыток. Подожди немного и попробуй снова.";
  }

  if (message.includes("expired") || message.includes("invalid") || message.includes("token")) {
    return "Код не подошёл или истёк. Запроси новый.";
  }

  if (
    error instanceof TypeError ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout")
  ) {
    return "Связь с сервисом входа прервалась. Код не отправлен — проверь интернет и нажми «Получить код» ещё раз.";
  }

  if (candidate.status === 401 || candidate.status === 403) {
    return "Сервис входа временно недоступен. Мы уже сохранили адрес — попробуй ещё раз чуть позже.";
  }

  return "Код не отправился. Адрес сохранён — нажми «Получить код» ещё раз.";
}
