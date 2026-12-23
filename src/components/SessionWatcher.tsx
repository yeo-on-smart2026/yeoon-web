"use client";

import { useBoothSync } from "@/hooks/useBoothSync";

/** 화면에 아무것도 그리지 않음 — active_session + controller_command 폴링만 담당 */
export default function SessionWatcher() {
  useBoothSync();
  return null;
}
