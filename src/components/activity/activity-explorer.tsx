"use client";
// SCR-P03 · SCR-P04 활동 가로 갤러리와 같은 화면에서 펼치는 상세 시안 (FN-P09 · P10).
import Link from "next/link";
import { flushSync } from "react-dom";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { formatKoreanDate, toParagraphs } from "@/lib/format";
import type { Dept } from "@/lib/schemas/common";
import styles from "./activity-explorer.module.css";

export type ExplorerItem = {
  id: string;
  title: string;
  dept: Dept;
  type: string;
  date: string;
  author: string;
  participants: number | null;
  body: string;
  instagramUrl: string | null;
  photos: { src: string; alt: string }[];
};

export function ActivityExplorer({ items }: { items: ExplorerItem[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const sharedPicture = useRef<HTMLElement | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [position, setPosition] = useState(0);
  const [overflowing, setOverflowing] = useState(false);
  const item = selected === null ? null : items[selected];

  const transition = useCallback((update: () => void, complete?: () => void) => {
    if (
      document.startViewTransition &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const animation = document.startViewTransition(update);
      if (complete) void animation.finished.catch(() => {}).then(complete);
    } else {
      update();
      complete?.();
    }
  }, []);

  const open = (index: number, trigger: HTMLButtonElement) => {
    returnFocus.current = trigger;
    const picture = trigger.querySelector<HTMLElement>("[data-shared-photo]");
    sharedPicture.current = picture;
    if (picture) picture.style.viewTransitionName = "activity-photo";
    transition(() => {
      if (picture) picture.style.viewTransitionName = "none";
      flushSync(() => setSelected(index));
      dialog.current?.showModal();
    });
  };
  const close = useCallback(() => {
    const picture = sharedPicture.current;
    transition(() => {
      dialog.current?.close();
      flushSync(() => setSelected(null));
      if (picture) picture.style.viewTransitionName = "activity-photo";
      returnFocus.current?.focus({ preventScroll: true });
    }, () => {
      if (picture) picture.style.viewTransitionName = "none";
      if (sharedPicture.current === picture) sharedPicture.current = null;
    });
  }, [transition]);

  useEffect(() => {
    if (selected === null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [selected]);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return;
      const delta =
        event.deltaY *
        (event.deltaMode === 1
          ? 18
          : event.deltaMode === 2
            ? el.clientWidth
            : 1);
      const canMove =
        delta > 0
          ? el.scrollLeft < el.scrollWidth - el.clientWidth - 1
          : el.scrollLeft > 1;
      if (!canMove) return;
      event.preventDefault();
      el.scrollLeft += delta;
    };
    const onScroll = () => {
      const max = el.scrollWidth - el.clientWidth;
      setOverflowing(max > 1);
      setPosition(max > 0 ? el.scrollLeft / max : 0);
    };
    const resize = new ResizeObserver(onScroll);
    resize.observe(el);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      resize.disconnect();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", onScroll);
    };
  }, [items]);

  const move = (direction: number) => {
    const el = rail.current;
    if (!el) return;
    el.scrollBy({
      left: direction * el.clientWidth * 0.65,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };

  return (
    <div className={styles.explorer}>
      <div
        className={styles.rail}
        ref={rail}
        aria-label="활동 사진 갤러리"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            move(event.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {items.map((activity, index) => (
          <button
            key={activity.id}
            className={styles.card}
            onClick={(event) => open(index, event.currentTarget)}
            aria-haspopup="dialog"
            aria-label={`${activity.title} 자세히 보기`}
          >
            <span
              className={styles.picture}
              data-shared-photo
            >
              {activity.photos[0] ? (
                // 공개 사진은 이미지 중계 API로, 시트 미연결 시안은 로컬 공개 사진 사본으로 표시한다.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activity.photos[0].src}
                  alt={activity.photos[0].alt}
                  loading={index < 3 ? "eager" : "lazy"}
                  draggable={false}
                />
              ) : (
                <span className={styles.placeholder}>
                  {activity.dept}
                  <span>HI-HIGH ARCHIVE</span>
                </span>
              )}
              <span className={styles.openHint} aria-hidden="true">
                자세히 보기 +
              </span>
            </span>
            <span className={styles.caption}>
              <span className={styles.category}>
                {activity.dept} / {activity.type}
              </span>
              <strong>{activity.title}</strong>
              <time dateTime={activity.date}>
                {formatKoreanDate(activity.date)}
              </time>
            </span>
          </button>
        ))}
      </div>
      <div className={styles.controls}>
        <span className={styles.hint}>스크롤하며 우리의 순간을 만나보세요</span>
        <span className={styles.progress} aria-hidden="true">
          <span
            style={{
              transform: `scaleX(${items.length < 2 ? 1 : 0.12 + position * 0.88})`,
            }}
          />
        </span>
        <div className={styles.arrows}>
          <button
            type="button"
            aria-label="이전 활동 보기"
            onClick={() => move(-1)}
            disabled={!overflowing || position <= 0}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="다음 활동 보기"
            onClick={() => move(1)}
            disabled={!overflowing || position >= 0.999}
          >
            →
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="activity-detail-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {item && (
          <div className={styles.sheet}>
            <button
              className={styles.close}
              onClick={close}
              autoFocus
              aria-label="활동 상세 닫기"
            >
              닫기 <span aria-hidden="true">×</span>
            </button>
            <article className={styles.story}>
              <p className={styles.category}>
                {item.dept} / {item.type}
              </p>
              <h2 id="activity-detail-title">{item.title}</h2>
              <p className={styles.date}>
                {formatKoreanDate(item.date)}
                {item.participants !== null
                  ? ` · ${item.participants}명과 함께`
                  : ""}
              </p>
              <div className={styles.body}>
                {toParagraphs(
                  item.body || "함께한 순간의 이야기를 곧 들려드릴게요.",
                ).map((text, i) => (
                  <p key={i}>{text}</p>
                ))}
              </div>
              <div className={styles.storyFoot}>
                {item.instagramUrl && (
                  <a
                    href={item.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    인스타그램에서 보기 →
                  </a>
                )}
                {!item.id.startsWith("preview-") && (
                  <Link href={`/activities/${item.id}`}>활동 상세 주소 →</Link>
                )}
                <small>© HI-HIGH{item.author ? ` · ${item.author}` : ""}</small>
              </div>
            </article>
            <div className={styles.photos}>
              {item.photos.length ? (
                item.photos.map((photo, index) => (
                  <figure
                    key={`${photo.src}-${index}`}
                    style={
                      index === 0
                        ? ({
                            viewTransitionName: "activity-photo",
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      loading={index ? "lazy" : "eager"}
                    />
                    <figcaption>
                      {String(index + 1).padStart(2, "0")} /{" "}
                      {String(item.photos.length).padStart(2, "0")}
                    </figcaption>
                  </figure>
                ))
              ) : (
                <div className={styles.detailPlaceholder}>
                  함께한 순간을 기록하고 있어요.
                </div>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
