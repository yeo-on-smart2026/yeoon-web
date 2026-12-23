"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// 리모컨 체감 반응 때문에 0.5초. 요청 2개×2회/초라 하루 8시간 전시 기준 Supabase 트래픽은 수십 MB 수준
const POLL_INTERVAL_MS = 500;

const ACTION_TO_KEY: Record<string, string> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  confirm: "Enter",
};

/**
 * 부스 화면의 외부 입력 두 가지를 한 폴링 루프에서 처리한다.
 *   1) active_session — Pi(NFC) 안착/이탈 → 홈으로 돌아가 대기 화면 ↔ 환영 화면 재렌더링
 *   2) controller_command — 컨트롤러(LILYGO T-RGB)의 ←/→/OK를 키 입력으로 바꿔 useKeyboardNav에 넘김
 *
 * 둘을 따로 폴링하면 어느 쪽 router 이동이 마지막에 실행될지 보장되지 않아서 한 루프로 합쳤다.
 * 같은 틱에 NFC가 바뀌면 NFC만 처리하고, 그 무렵 들어온 컨트롤러 명령은 버린다
 * (새로 렌더링된 화면에 이전 화면 기준으로 누른 OK가 적용되는 것을 막기 위해).
 * 웹소켓이 부스 네트워크에서 막혀 있어 Realtime 대신 REST 폴링을 쓴다.
 */
export function useBoothSync() {
  const router = useRouter();
  const lastProfileId = useRef<string | null | undefined>(undefined);
  const lastTriggeredAt = useRef<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    async function poll() {
      // 응답이 0.5초보다 늦어도 요청이 겹쳐 쌓이지 않게
      if (inFlight) return;
      inFlight = true;
      try {
        await pollOnce();
      } finally {
        inFlight = false;
      }
    }

    async function pollOnce() {
      // 두 테이블을 동시에 조회하되, 우선순위 판단은 아래에서 NFC → 컨트롤러 순으로
      const [session, command] = await Promise.all([
        supabase.from("active_session").select("profile_id").eq("id", "kiosk-01").single(),
        supabase.from("controller_command").select("action, triggered_at").eq("id", "controller-01").single(),
      ]);
      if (cancelled) return;

      if (!session.error) {
        const profileId = session.data?.profile_id ?? null;
        if (lastProfileId.current === undefined) {
          // 최초 조회는 기준값만 세팅 (페이지는 이미 이 상태로 렌더링됨)
          lastProfileId.current = profileId;
        } else if (lastProfileId.current !== profileId) {
          lastProfileId.current = profileId;
          // 다음 틱에 controller_command를 기준값으로만 다시 읽게 해서 겹친 명령을 버림
          lastTriggeredAt.current = undefined;
          router.push("/");
          router.refresh();
          return;
        }
      }

      if (command.error || !command.data) return;

      const { action, triggered_at } = command.data;
      if (lastTriggeredAt.current === undefined) {
        lastTriggeredAt.current = triggered_at;
        return;
      }
      if (lastTriggeredAt.current === triggered_at) return;
      lastTriggeredAt.current = triggered_at;

      const key = action ? ACTION_TO_KEY[action] : undefined;
      if (key) window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    }

    poll();
    const id = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [router]);
}
