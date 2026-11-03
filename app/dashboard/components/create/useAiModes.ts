"use client";

import { createContext, createElement, useContext, type ReactElement, type ReactNode } from "react";

/**
 * Whether this user sees the AI Film / AI Clip create modes (rollout flag
 * VIDEO_AI_MODES, resolved once in the dashboard layout). The server actions
 * and upload route re-check it authoritatively.
 */
const AiModesContext = createContext(false);

export function AiModesProvider({ enabled, children }: { enabled: boolean; children: ReactNode }): ReactElement {
  return createElement(AiModesContext.Provider, { value: enabled }, children);
}

export function useAiModesEnabled(): boolean {
  return useContext(AiModesContext);
}
