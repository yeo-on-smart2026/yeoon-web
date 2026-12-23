"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const FOCUS_CLASS = "kbnav-focused";

function navItems(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-nav-item]"));
}

/**
 * 키보드 이벤트를 화면 내비게이션으로 변환한다. 입력원은 컨트롤러 리모컨 —
 * useBoothSync가 controller_command(←/→/OK)를 합성 keydown으로 바꿔 넘겨준다.
 *   ArrowRight/Left → [data-nav-item] 간 포커스 이동
 *   Enter           → 포커스된 요소 클릭
 *   Escape          → 열려있는 [data-nav-escape](뒤로가기/닫기 버튼) 클릭, 없으면 router.back()
 */
export function useKeyboardNav() {
  const pathname = usePathname();
  const router = useRouter();
  const indexRef = useRef(0);

  useEffect(() => {
    indexRef.current = 0;

    function applyFocus() {
      const els = navItems();
      els.forEach((el, i) =>
        el.classList.toggle(FOCUS_CLASS, i === indexRef.current),
      );
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        const escapeTarget =
          document.querySelector<HTMLElement>("[data-nav-escape]");
        if (escapeTarget) escapeTarget.click();
        else router.back();
        return;
      }

      const els = navItems();
      if (els.length === 0) return;

      // 추모 메세지 시트 열고 닫을 때처럼 같은 페이지 안에서 nav item 개수가 바뀌면 범위 안으로 당김
      if (indexRef.current >= els.length) indexRef.current = els.length - 1;

      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          indexRef.current = (indexRef.current + 1) % els.length;
          applyFocus();
          break;
        case "ArrowLeft":
          e.preventDefault();
          indexRef.current = (indexRef.current - 1 + els.length) % els.length;
          applyFocus();
          break;
        case "Enter":
          e.preventDefault();
          els[indexRef.current]?.click();
          break;
      }
    }

    applyFocus();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname, router]);
}
