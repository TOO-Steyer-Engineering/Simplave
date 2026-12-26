"use client";

import { createContext, useContext } from "react";

export const PunchClockDayTotalContext = createContext("00:00");

export function usePunchClockDayTotal() {
  return useContext(PunchClockDayTotalContext);
}
