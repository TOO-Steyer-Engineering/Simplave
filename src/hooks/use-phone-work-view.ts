"use client";

import { useEffect, useState } from "react";

import {
  PHONE_WORK_VIEW_CHANGE_EVENT,
  readPhoneWorkView,
  syncPhoneWorkViewCookie,
  type PhoneWorkView,
} from "@/lib/nav/phone-work-view";

export function usePhoneWorkView(): PhoneWorkView {
  const [view, setView] = useState<PhoneWorkView>("full");

  useEffect(() => {
    const sync = () => setView(readPhoneWorkView());
    sync();
    // Ältere Wahl (nur im Browser gespeichert) auch dem Server mitteilen.
    syncPhoneWorkViewCookie(readPhoneWorkView());
    window.addEventListener(PHONE_WORK_VIEW_CHANGE_EVENT, sync);
    return () => window.removeEventListener(PHONE_WORK_VIEW_CHANGE_EVENT, sync);
  }, []);

  return view;
}
