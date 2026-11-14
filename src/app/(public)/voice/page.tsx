// SCR-P08 한마디 작성 (FN-P16): 초록 띠 아래 왼쪽 작성 카드(3단계 말풍선 폼) + 오른쪽 최근 공개 한마디 세 개(2026-11-14). 벽은 /voice/wall(SCR-P08-1).
// voice_on이 아니면 한 줄 안내만. 정적 페이지(config 태그).
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/common";
import { VoiceForm } from "@/components/voice/voice-form";
import { COPY } from "@/lib/copy";
import { formatShortDate } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicVoices } from "@/lib/repo/voices";
import { VOICE_GROUP_KIND, VOICE_GROUPS, voiceGroup } from "@/lib/schemas/voice";
import { submitVoiceFormAction } from "./actions";

export const metadata: Metadata = { title: "한마디", description: "이름 없이 남기는 하이하이의 한마디" };

export default async function VoicePage() {
  const config = await getSiteConfig();
  if (!config.voice_on) {
    return (
      <main>
        <PageHeader eyebrow="Voices" title="한마디" description={COPY.voiceOff} />
      </main>
    );
  }

  // 쓰기 전에 분위기를 볼 수 있게 최근 공개 한마디 세 개(못 불러오면 폼만)
  const recent = (await getPublicVoices().catch(() => [])).slice(0, 3);

  return (
    <main>
      <PageHeader eyebrow="Voices" title="한마디" description="이름은 받지 않아요. 편하게 남겨 주세요." />
      <section className="container section compact voice-write" data-recent={recent.length > 0 || undefined}>
        <div className="voice-write-card">
          <div className="voice-write-top">
            <h2 className="voice-write-title">무슨 이야기든 좋아요</h2>
            <Link className="voice-wall-link" href="/voice/wall">
              모두의 한마디 보기
            </Link>
          </div>
          <VoiceForm kinds={VOICE_GROUPS.map((g) => ({ label: g, value: VOICE_GROUP_KIND[g] }))} action={submitVoiceFormAction} />
        </div>
        {recent.length > 0 && (
          <aside className="voice-recent" aria-labelledby="voice-recent-title">
            <h2 id="voice-recent-title">최근 한마디</h2>
            <ul>
              {recent.map((v) => (
                <li key={v.id}>
                  <p className="voice-recent-meta">
                    <span>{voiceGroup(v.kind)}</span>
                    <time dateTime={v.createdAt.slice(0, 10)}>{formatShortDate(v.createdAt.slice(0, 10))}</time>
                  </p>
                  <p className="voice-recent-body">{v.body}</p>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </section>
    </main>
  );
}
