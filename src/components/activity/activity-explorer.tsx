"use client";
// SCR-P03 · SCR-P04 활동 가로 갤러리와 같은 화면에서 펼치는 상세 시안 (FN-P09 · P10).
// 넓은 화면에서는 페이지를 한 화면에 고정하고, 휠 · 트랙패드 입력을 갤러리의 가로 이동으로만 바꾼다.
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

/** 페이지를 고정하고 휠을 가로 이동으로 쓰는 조건. archive-layout.css의 미디어 쿼리와 같아야 한다. */
export const STAGE_QUERY =
  "(min-width: 900px) and (min-height: 600px) and (hover: hover) and (pointer: fine)";

const TINT: Record<Dept, string> = {
  홍보부: "promo",
  문화부: "culture",
  봉사부: "volunteer",
  공통: "common",
};

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ActivityExplorer({ items }: { items: ExplorerItem[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const sharedPicture = useRef<HTMLElement | null>(null);
  const glide = useRef<(left: number) => void>(() => {});
  const [selected, setSelected] = useState<number | null>(null);
  const [shot, setShot] = useState(0);
  const [position, setPosition] = useState(0);
  const [overflowing, setOverflowing] = useState(false);
  const item = selected === null ? null : items[selected];

  const transition = useCallback(
    (update: () => void, complete?: () => void) => {
      if (document.startViewTransition && !reducedMotion()) {
        const animation = document.startViewTransition(update);
        if (complete) void animation.finished.catch(() => {}).then(complete);
      } else {
        update();
        complete?.();
      }
    },
    [],
  );

  const open = (index: number, trigger: HTMLButtonElement) => {
    returnFocus.current = trigger;
    const picture = trigger.querySelector<HTMLElement>("[data-shared-photo]");
    sharedPicture.current = picture;
    if (picture) picture.style.viewTransitionName = "activity-photo";
    transition(() => {
      if (picture) picture.style.viewTransitionName = "none";
      flushSync(() => {
        setShot(0);
        setSelected(index);
      });
      dialog.current?.showModal();
    });
  };
  const close = useCallback(() => {
    const picture = sharedPicture.current;
    transition(
      () => {
        dialog.current?.close();
        flushSync(() => setSelected(null));
        if (picture) picture.style.viewTransitionName = "activity-photo";
        returnFocus.current?.focus({ preventScroll: true });
      },
      () => {
        if (picture) picture.style.viewTransitionName = "none";
        if (sharedPicture.current === picture) sharedPicture.current = null;
      },
    );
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
    const stage = window.matchMedia(STAGE_QUERY);
    let target = el.scrollLeft;
    let frame = 0;

    const max = () => Math.max(0, el.scrollWidth - el.clientWidth);
    const clamp = (value: number) => Math.min(max(), Math.max(0, value));
    // 목표 위치를 향해 매 프레임 조금씩 다가가며 관성처럼 부드럽게 멈춘다.
    const step = () => {
      target = clamp(target);
      const diff = target - el.scrollLeft;
      if (Math.abs(diff) < 1) {
        el.scrollLeft = target;
        frame = 0;
        return;
      }
      const before = el.scrollLeft;
      el.scrollLeft += diff * 0.14;
      // 더 움직일 수 없으면(끝 · 소수점 반올림) 멈춘다. 계속 돌면 다른 이동을 되돌린다.
      if (el.scrollLeft === before) {
        target = before;
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(step);
    };
    const to = (left: number) => {
      target = clamp(left);
      if (reducedMotion()) {
        el.scrollLeft = target;
        return;
      }
      if (!frame) frame = requestAnimationFrame(step);
    };
    glide.current = to;

    const unit = (event: WheelEvent) =>
      event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? el.clientWidth : 1;

    // 고정 화면: 화면 어디서든 휠 · 트랙패드 입력을 가로 이동으로 바꾼다. 페이지는 움직이지 않는다.
    const onStageWheel = (event: WheelEvent) => {
      if (event.ctrlKey || dialog.current?.open) return;
      if (event.target instanceof Node && dialog.current?.contains(event.target))
        return;
      const dominant =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      event.preventDefault();
      if (max() <= 1) return;
      if (!frame) target = el.scrollLeft;
      to(target + dominant * unit(event));
    };
    // 작은 화면 · 낮은 화면: 갤러리 위에서만 세로 휠을 가로로, 양 끝에서는 페이지 스크롤로 넘긴다.
    const onRailWheel = (event: WheelEvent) => {
      if (stage.matches) return;
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return;
      const delta = event.deltaY * unit(event);
      const canMove =
        delta > 0 ? el.scrollLeft < max() - 1 : el.scrollLeft > 1;
      if (!canMove) return;
      event.preventDefault();
      el.scrollLeft += delta;
    };
    const onScroll = () => {
      // 터치 · 스크롤바 등 직접 이동한 경우에는 목표 위치를 현재 위치로 맞춘다.
      if (!frame) target = el.scrollLeft;
      const m = max();
      setOverflowing(m > 1);
      setPosition(m > 0 ? el.scrollLeft / m : 0);
    };
    const bind = () => {
      window.removeEventListener("wheel", onStageWheel);
      if (stage.matches)
        window.addEventListener("wheel", onStageWheel, { passive: false });
    };

    const resize = new ResizeObserver(onScroll);
    resize.observe(el);
    bind();
    stage.addEventListener("change", bind);
    el.addEventListener("wheel", onRailWheel, { passive: false });
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      stage.removeEventListener("change", bind);
      window.removeEventListener("wheel", onStageWheel);
      el.removeEventListener("wheel", onRailWheel);
      el.removeEventListener("scroll", onScroll);
    };
  }, [items]);

  const move = (direction: number) => {
    const el = rail.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const distance = card ? card.offsetWidth + 28 : el.clientWidth * 0.5;
    glide.current(el.scrollLeft + direction * distance);
  };

  const current =
    items.length < 2 ? 1 : Math.round(position * (items.length - 1)) + 1;
  const pad = (n: number) => String(n).padStart(2, "0");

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
        {items.map((activity, index) => {
          const excerpt = toParagraphs(activity.body)[0];
          return (
            <div
              key={activity.id}
              className={styles.card}
              data-card
              data-tint={TINT[activity.dept]}
            >
              <button
                type="button"
                className={styles.hit}
                onClick={(event) => open(index, event.currentTarget)}
                aria-haspopup="dialog"
                aria-label={`${activity.title} 자세히 보기`}
              >
                <span className={styles.picture} data-shared-photo>
                  {activity.photos[0] ? (
                    <>
                      {/* 같은 사진을 흐리게 깐 바탕: 비율이 달라도 사진을 자르지 않고 빈 곳을 자연스럽게 채운다. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className={styles.backdrop}
                        src={activity.photos[0].src}
                        alt=""
                        aria-hidden="true"
                        loading={index < 4 ? "eager" : "lazy"}
                        draggable={false}
                      />
                      {/* 공개 사진은 이미지 중계 API로, 시트 미연결 시안은 로컬 공개 사진 사본으로 표시한다. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className={styles.photo}
                        src={activity.photos[0].src}
                        alt={activity.photos[0].alt}
                        loading={index < 4 ? "eager" : "lazy"}
                        draggable={false}
                      />
                    </>
                  ) : (
                    <span className={styles.placeholder}>{activity.dept === "공통" ? "HI-HIGH" : activity.dept}</span>
                  )}
                </span>
                <span className={styles.caption}>
                  <span className={styles.meta}>
                    {activity.dept !== "공통" && <span>{activity.dept}</span>}
                    <time dateTime={activity.date}>
                      {formatKoreanDate(activity.date)}
                    </time>
                  </span>
                  <strong>{activity.title}</strong>
                  {excerpt && <span className={styles.excerpt}>{excerpt}</span>}
                </span>
              </button>
              {activity.instagramUrl && (
                <a
                  className={styles.cardInstagram}
                  href={activity.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${activity.title} 인스타그램 게시물 열기`}
                >
                  Instagram
                </a>
              )}
            </div>
          );
        })}
      </div>
      <div className={styles.controls} data-overflowing={overflowing || undefined}>
        <span className={styles.counter} aria-hidden="true">
          <b>{pad(current)}</b> / {pad(items.length)}
        </span>
        <span className={styles.progress} aria-hidden="true">
          <span
            style={{
              transform: `scaleX(${items.length < 2 ? 1 : 0.08 + position * 0.92})`,
            }}
          />
        </span>
        <div className={styles.arrows}>
          <button
            type="button"
            aria-label="이전 활동 보기"
            onClick={() => move(-1)}
            disabled={!overflowing || position <= 0.001}
          >
            이전
          </button>
          <button
            type="button"
            aria-label="다음 활동 보기"
            onClick={() => move(1)}
            disabled={!overflowing || position >= 0.999}
          >
            다음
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
        onKeyDown={(event) => {
          if (!item || item.photos.length < 2) return;
          if (event.key === "ArrowRight") setShot((n) => Math.min(item.photos.length - 1, n + 1));
          if (event.key === "ArrowLeft") setShot((n) => Math.max(0, n - 1));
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
              닫기
            </button>
            <article className={styles.story}>
              <p className={styles.category}>
                {item.dept === "공통" ? item.type : `${item.dept} · ${item.type}`}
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
                    className={styles.instagramButton}
                    href={item.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    인스타그램 게시물 보기
                  </a>
                )}
                {!item.id.startsWith("preview-") && (
                  <Link className={styles.textLink} href={`/activities/${item.id}`}>
                    활동 상세 주소
                  </Link>
                )}
                <small>
                  © HI-HIGH
                  {item.author && item.author !== "HI-HIGH" ? ` · ${item.author}` : ""}
                </small>
              </div>
            </article>
            <div className={styles.photos}>
              {item.photos.length ? (
                <>
                  {/* 한 번에 한 장을 화면 안에 다 들어오게(원본 비율), 아래 작은 사진으로 넘긴다 */}
                  <figure
                    className={styles.viewer}
                    style={
                      shot === 0
                        ? ({
                            viewTransitionName: "activity-photo",
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      key={item.photos[shot]?.src}
                      src={item.photos[Math.min(shot, item.photos.length - 1)]!.src}
                      alt={item.photos[Math.min(shot, item.photos.length - 1)]!.alt}
                    />
                  </figure>
                  {item.photos.length > 1 && (
                    <>
                      <div className={styles.viewerBar}>
                        <button type="button" onClick={() => setShot((n) => Math.max(0, n - 1))} disabled={shot === 0}>
                          이전
                        </button>
                        <span aria-live="polite">
                          {pad(shot + 1)} / {pad(item.photos.length)}
                        </span>
                        <button type="button" onClick={() => setShot((n) => Math.min(item.photos.length - 1, n + 1))} disabled={shot >= item.photos.length - 1}>
                          다음
                        </button>
                      </div>
                      <ul className={styles.thumbs} aria-label="사진 고르기">
                        {item.photos.map((photo, index) => (
                          <li key={`${photo.src}-${index}`}>
                            <button
                              type="button"
                              aria-current={index === shot ? "true" : undefined}
                              aria-label={`${index + 1}번째 사진 보기`}
                              onClick={() => setShot(index)}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={photo.src.replace(/w=\d+/, "w=400")} alt="" loading="lazy" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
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
