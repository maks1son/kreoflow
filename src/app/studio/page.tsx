"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clapperboard,
  Film,
  FolderOpen,
  HelpCircle,
  ImagePlus,
  LogOut,
  Play,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import {
  type AdVideoDraft,
  createSynthesiaVideo,
  isSynthesiaConnected,
} from "@/lib/video-engine/synthesia";
import "./studio.css";

const DRAFT_KEY = "kreoflow.video-draft.v1";
const DISMISSED_HINTS_KEY = "kreoflow.video-hints.v1";

const initialDraft: AdVideoDraft = {
  projectName: "",
  productName: "",
  productUrl: "",
  audience: "",
  offer: "",
  script: "",
  callToAction: "",
  goal: "sales",
  format: "9:16",
  duration: "30",
  presenter: "avatar",
  style: "editorial",
  language: "ru-RU",
};

type HintId = "product" | "audience" | "message" | "script";

const hintCopy: Record<HintId, { title: string; text: string }> = {
  product: {
    title: "Начни с продукта",
    text: "Название и ссылка дадут системе контекст. Ссылку можно добавить позже.",
  },
  audience: {
    title: "Опиши одного человека",
    text: "Не «все покупатели», а конкретный зритель: кто он и чего хочет.",
  },
  message: {
    title: "Один ролик — одна мысль",
    text: "Сформулируй главное обещание без длинного списка преимуществ.",
  },
  script: {
    title: "Говори естественно",
    text: "30 секунд — примерно 55–70 слов. Пиши так, как сказал бы вслух.",
  },
};

const completionRules: Record<HintId, (draft: AdVideoDraft) => boolean> = {
  product: (draft) => draft.productName.trim().length >= 2,
  audience: (draft) => draft.audience.trim().length >= 12,
  message: (draft) => draft.offer.trim().length >= 12,
  script: (draft) =>
    draft.script.trim().length >= 30 && draft.callToAction.trim().length >= 3,
};

export default function StudioPage() {
  return (
    <Suspense fallback={<StudioFallback />}>
      <ProtectedRoute requireConfigured>
        <VideoStudio />
      </ProtectedRoute>
    </Suspense>
  );
}

function StudioFallback() {
  return (
    <main className="studio-fallback" aria-live="polite">
      Открываем мастерскую…
    </main>
  );
}

function VideoStudio() {
  const { user, signOut } = useAuth();
  const [draft, setDraft] = useState(initialDraft);
  const [dismissedHints, setDismissedHints] = useState<HintId[]>([]);
  const [assetName, setAssetName] = useState("");
  const [assetPreview, setAssetPreview] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [submission, setSubmission] = useState<
    "idle" | "saving" | "prepared" | "queued" | "error"
  >("idle");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const savedDraft = window.localStorage.getItem(DRAFT_KEY);
        const savedHints = window.localStorage.getItem(DISMISSED_HINTS_KEY);
        if (savedDraft) {
          setDraft({
            ...initialDraft,
            ...(JSON.parse(savedDraft) as Partial<AdVideoDraft>),
          });
        }
        if (savedHints) setDismissedHints(JSON.parse(savedHints) as HintId[]);
      } catch {
        setDraft(initialDraft);
        setDismissedHints([]);
      } finally {
        setLoaded(true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft, loaded]);

  useEffect(() => {
    if (!loaded) return;
    window.localStorage.setItem(DISMISSED_HINTS_KEY, JSON.stringify(dismissedHints));
  }, [dismissedHints, loaded]);

  useEffect(
    () => () => {
      if (assetPreview) URL.revokeObjectURL(assetPreview);
    },
    [assetPreview],
  );

  const completedSteps = useMemo(
    () =>
      (Object.keys(completionRules) as HintId[]).filter((id) =>
        completionRules[id](draft),
      ),
    [draft],
  );

  const activeHints = useMemo(
    () =>
      (Object.keys(hintCopy) as HintId[]).filter(
        (id) => !dismissedHints.includes(id) && !completedSteps.includes(id),
      ),
    [completedSteps, dismissedHints],
  );

  const progress = Math.round((completedSteps.length / 4) * 100);
  const wordCount = draft.script.trim()
    ? draft.script.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const isReady = completedSteps.length === 4;
  const connected = isSynthesiaConnected();

  function update<K extends keyof AdVideoDraft>(key: K, value: AdVideoDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSubmission("idle");
    setFeedback("");
  }

  function dismissHint(id: HintId) {
    setDismissedHints((current) =>
      current.includes(id) ? current : [...current, id],
    );
  }

  function resetHints() {
    setDismissedHints([]);
  }

  function chooseAsset(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (assetPreview) URL.revokeObjectURL(assetPreview);
    setAssetName(file.name);
    setAssetPreview(URL.createObjectURL(file));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isReady) {
      setSubmission("error");
      setFeedback("Заполни четыре основных шага — они отмечены слева.");
      return;
    }

    setSubmission("saving");
    setFeedback("");
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

    if (!connected) {
      setSubmission("prepared");
      setFeedback(
        "Проект сохранён и готов к Synthesia. Для реального рендера осталось подключить защищённый API-ключ.",
      );
      return;
    }

    try {
      const job = await createSynthesiaVideo(draft);
      setSubmission("queued");
      setFeedback(`Synthesia приняла проект. Номер задачи: ${job.id}.`);
    } catch {
      setSubmission("error");
      setFeedback(
        "Synthesia не приняла проект. Черновик сохранён — можно повторить отправку.",
      );
    }
  }

  return (
    <main className="studio-page">
      <header className="studio-header">
        <Link href="/" className="studio-brand" aria-label="KreoFlow, на главную">
          KreoFlow
        </Link>
        <nav className="studio-nav" aria-label="Разделы аккаунта">
          <Link href="/studio" aria-current="page">
            Создать видео
          </Link>
          <Link href="/studio/orders">
            <FolderOpen aria-hidden="true" />
            Проекты
          </Link>
        </nav>
        <div className="studio-account">
          <span title={user?.email || ""}>{user?.email?.split("@")[0] || "Аккаунт"}</span>
          <button type="button" onClick={() => void signOut()} aria-label="Выйти из аккаунта">
            <LogOut aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="studio-layout">
        <aside className="studio-rail">
          <div className="studio-rail__intro">
            <p className="studio-kicker">Новый проект</p>
            <h1>Собери рекламный ролик.</h1>
            <p>Заполни основу — KreoFlow подготовит проект к генерации в Synthesia.</p>
          </div>

          <div className="studio-progress" aria-label={`Готово на ${progress}%`}>
            <div>
              <span>Готовность</span>
              <strong>{progress}%</strong>
            </div>
            <span className="studio-progress__track">
              <i style={{ width: `${progress}%` }} />
            </span>
          </div>

          <ol className="studio-checklist">
            {(["product", "audience", "message", "script"] as HintId[]).map(
              (id, index) => {
                const complete = completedSteps.includes(id);
                return (
                  <li key={id} className={complete ? "is-complete" : ""}>
                    <span>{complete ? <Check aria-hidden="true" /> : `0${index + 1}`}</span>
                    <div>
                      <strong>{hintCopy[id].title}</strong>
                      <small>{complete ? "Готово" : "Нужно заполнить"}</small>
                    </div>
                  </li>
                );
              },
            )}
          </ol>

          <div className="studio-engine">
            <div className="studio-engine__mark">
              <WandSparkles aria-hidden="true" />
            </div>
            <div>
              <span>Видеодвижок</span>
              <strong>Synthesia AI</strong>
              <small>{connected ? "API подключён" : "Готов к подключению"}</small>
            </div>
            <i className={connected ? "is-connected" : ""} aria-hidden="true" />
          </div>
        </aside>

        <section className="studio-workspace">
          <header className="studio-workspace__head">
            <div>
              <p className="studio-kicker">Creative brief / 01</p>
              <h2>Что будем рекламировать?</h2>
            </div>
            <span>Черновик сохраняется автоматически</span>
          </header>

          <form className="studio-form" onSubmit={submit}>
            <div className="studio-form__row">
              <Field
                label="Название проекта"
                htmlFor="project-name"
                optional
                className="studio-field--wide"
              >
                <input
                  id="project-name"
                  value={draft.projectName}
                  onChange={(event) => update("projectName", event.target.value)}
                  placeholder="Например, запуск летней коллекции"
                />
              </Field>
              <Field label="Язык" htmlFor="language">
                <select
                  id="language"
                  value={draft.language}
                  onChange={(event) =>
                    update("language", event.target.value as AdVideoDraft["language"])
                  }
                >
                  <option value="ru-RU">Русский</option>
                  <option value="en-US">English</option>
                </select>
              </Field>
            </div>

            <section className="studio-form__section" data-complete={completedSteps.includes("product")}>
              <SectionHeading number="01" title="Продукт" done={completedSteps.includes("product")} />
              <div className="studio-form__row">
                <Field label="Название продукта" htmlFor="product-name" className="studio-field--wide">
                  <input
                    id="product-name"
                    value={draft.productName}
                    onChange={(event) => update("productName", event.target.value)}
                    placeholder="Что увидит зритель"
                    required
                  />
                </Field>
                <Field label="Ссылка" htmlFor="product-url" optional>
                  <input
                    id="product-url"
                    type="url"
                    value={draft.productUrl}
                    onChange={(event) => update("productUrl", event.target.value)}
                    placeholder="https://..."
                  />
                </Field>
              </div>
              <AssetPicker
                assetName={assetName}
                preview={assetPreview}
                onChange={chooseAsset}
              />
              {activeHints.includes("product") && (
                <Hint id="product" onClose={() => dismissHint("product")} />
              )}
            </section>

            <section className="studio-form__section" data-complete={completedSteps.includes("audience")}>
              <SectionHeading number="02" title="Зритель и цель" done={completedSteps.includes("audience")} />
              <Field label="Кому показываем ролик" htmlFor="audience">
                <textarea
                  id="audience"
                  value={draft.audience}
                  onChange={(event) => update("audience", event.target.value)}
                  placeholder="Например: владельцы небольших брендов, которым нужно быстро запускать рекламу"
                  rows={3}
                  required
                />
              </Field>
              <ChoiceGroup
                label="Главная цель"
                value={draft.goal}
                options={[
                  ["sales", "Продажи"],
                  ["leads", "Заявки"],
                  ["awareness", "Узнаваемость"],
                ]}
                onChange={(value) => update("goal", value as AdVideoDraft["goal"])}
              />
              {activeHints.includes("audience") && (
                <Hint id="audience" onClose={() => dismissHint("audience")} />
              )}
            </section>

            <section className="studio-form__section" data-complete={completedSteps.includes("message")}>
              <SectionHeading number="03" title="Главная мысль" done={completedSteps.includes("message")} />
              <Field label="Что обещаем зрителю" htmlFor="offer">
                <textarea
                  id="offer"
                  value={draft.offer}
                  onChange={(event) => update("offer", event.target.value)}
                  placeholder="Один результат, который человек получит от продукта"
                  rows={3}
                  required
                />
              </Field>
              <div className="studio-form__row">
                <ChoiceGroup
                  label="Подача"
                  value={draft.presenter}
                  options={[
                    ["avatar", "AI-ведущий"],
                    ["voiceover", "Закадровый голос"],
                    ["product", "Только продукт"],
                  ]}
                  onChange={(value) =>
                    update("presenter", value as AdVideoDraft["presenter"])
                  }
                />
                <ChoiceGroup
                  label="Характер"
                  value={draft.style}
                  options={[
                    ["editorial", "Редакционный"],
                    ["clean", "Чистый"],
                    ["bold", "Смелый"],
                  ]}
                  onChange={(value) => update("style", value as AdVideoDraft["style"])}
                />
              </div>
              {activeHints.includes("message") && (
                <Hint id="message" onClose={() => dismissHint("message")} />
              )}
            </section>

            <section className="studio-form__section" data-complete={completedSteps.includes("script")}>
              <SectionHeading number="04" title="Текст ролика" done={completedSteps.includes("script")} />
              <Field
                label="Текст для Synthesia"
                htmlFor="script"
                meta={`${wordCount} слов · ориентир 55–70`}
              >
                <textarea
                  id="script"
                  value={draft.script}
                  onChange={(event) => update("script", event.target.value)}
                  placeholder="Напиши готовый текст или начни с основной мысли — позже здесь появится AI-помощник"
                  rows={6}
                  required
                />
              </Field>
              <Field label="Призыв к действию" htmlFor="call-to-action">
                <input
                  id="call-to-action"
                  value={draft.callToAction}
                  onChange={(event) => update("callToAction", event.target.value)}
                  placeholder="Например: Попробовать бесплатно"
                  required
                />
              </Field>
              <div className="studio-form__row">
                <ChoiceGroup
                  label="Формат"
                  value={draft.format}
                  options={[
                    ["9:16", "9:16"],
                    ["1:1", "1:1"],
                    ["16:9", "16:9"],
                  ]}
                  onChange={(value) => update("format", value as AdVideoDraft["format"])}
                />
                <ChoiceGroup
                  label="Длительность"
                  value={draft.duration}
                  options={[
                    ["15", "15 сек"],
                    ["30", "30 сек"],
                    ["45", "45 сек"],
                  ]}
                  onChange={(value) =>
                    update("duration", value as AdVideoDraft["duration"])
                  }
                />
              </div>
              {activeHints.includes("script") && (
                <Hint id="script" onClose={() => dismissHint("script")} />
              )}
            </section>

            <footer className="studio-submit">
              <div aria-live="polite">
                <span>{isReady ? "Бриф готов" : `Заполнено ${completedSteps.length} из 4 шагов`}</span>
                <p className={submission === "error" ? "is-error" : ""}>
                  {feedback || "Можно вернуться позже — всё останется в этом браузере."}
                </p>
              </div>
              <button type="submit" disabled={submission === "saving"}>
                {submission === "saving"
                  ? "Отправляем…"
                  : connected
                    ? "Создать видео в Synthesia"
                    : "Подготовить для Synthesia"}
                <ArrowRight aria-hidden="true" />
              </button>
            </footer>
          </form>
        </section>

        <aside className="studio-preview">
          <header className="studio-preview__head">
            <div>
              <p className="studio-kicker">Предпросмотр</p>
              <strong>{draft.format} · {draft.duration} сек</strong>
            </div>
            <button type="button" aria-label="Помощь по предпросмотру">
              <HelpCircle aria-hidden="true" />
            </button>
          </header>

          <div className={`studio-device studio-device--${draft.format.replace(":", "-")}`}>
            <div className="studio-device__screen">
              {assetPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetPreview} alt="" />
              ) : (
                <div className="studio-device__empty">
                  <Clapperboard aria-hidden="true" />
                  <span>Добавь фото продукта</span>
                </div>
              )}
              <div className="studio-device__grade" />
              <div className="studio-device__copy">
                <span>{draft.productName || "Название продукта"}</span>
                <strong>{draft.offer || "Главная мысль рекламного ролика"}</strong>
                <small>{draft.callToAction || "Призыв к действию"} <ChevronRight aria-hidden="true" /></small>
              </div>
              <button type="button" aria-label="Воспроизвести черновой ролик">
                <Play aria-hidden="true" fill="currentColor" />
              </button>
            </div>
          </div>

          <div className="studio-preview__spec">
            <div>
              <Film aria-hidden="true" />
              <span>
                <small>Подача</small>
                <strong>
                  {draft.presenter === "avatar"
                    ? "AI-ведущий"
                    : draft.presenter === "voiceover"
                      ? "Закадровый голос"
                      : "Только продукт"}
                </strong>
              </span>
            </div>
            <div>
              <Sparkles aria-hidden="true" />
              <span>
                <small>Движок</small>
                <strong>Synthesia AI</strong>
              </span>
            </div>
          </div>

          {dismissedHints.length > 0 && (
            <button type="button" className="studio-reset-hints" onClick={resetHints}>
              Показать закрытые подсказки
            </button>
          )}
        </aside>
      </div>
    </main>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  meta,
  className = "",
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  meta?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`studio-field ${className}`} htmlFor={htmlFor}>
      <span>
        <strong>{label}</strong>
        <small>{meta || (optional ? "необязательно" : "")}</small>
      </span>
      {children}
    </label>
  );
}

function SectionHeading({
  number,
  title,
  done,
}: {
  number: string;
  title: string;
  done: boolean;
}) {
  return (
    <header className="studio-section-heading">
      <span>{done ? <Check aria-hidden="true" /> : number}</span>
      <h3>{title}</h3>
      {done && <small>готово</small>}
    </header>
  );
}

function Hint({ id, onClose }: { id: HintId; onClose: () => void }) {
  return (
    <aside className="studio-hint" aria-label={`Подсказка: ${hintCopy[id].title}`}>
      <WandSparkles aria-hidden="true" />
      <div>
        <strong>{hintCopy[id].title}</strong>
        <p>{hintCopy[id].text}</p>
      </div>
      <button type="button" onClick={onClose} aria-label="Закрыть подсказку">
        <X aria-hidden="true" />
      </button>
    </aside>
  );
}

function ChoiceGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="studio-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            className={value === key ? "is-active" : ""}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function AssetPicker({
  assetName,
  preview,
  onChange,
}: {
  assetName: string;
  preview: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className={`studio-asset ${preview ? "has-asset" : ""}`}>
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onChange} />
      <span className="studio-asset__icon">
        {preview ? <Check aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
      </span>
      <span>
        <strong>{assetName || "Добавить фото продукта"}</strong>
        <small>PNG, JPG или WebP · до 10 МБ</small>
      </span>
      <b>{preview ? "Заменить" : "Выбрать файл"}</b>
    </label>
  );
}
