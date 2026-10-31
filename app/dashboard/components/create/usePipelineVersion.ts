"use client";

import { createContext, createElement, useContext, type ReactElement, type ReactNode } from "react";

/**
 * Which video pipeline new generations from this user will run (1 = legacy,
 * 2 = quality pipeline). Resolved once in the dashboard layout from the
 * rollout env; the server action re-resolves it authoritatively at submit.
 * Forms use it only to show controls that v1 renders would ignore.
 */
const PipelineVersionContext = createContext<1 | 2>(1);

export function PipelineVersionProvider({
  version,
  children,
}: {
  version: 1 | 2;
  children: ReactNode;
}): ReactElement {
  return createElement(PipelineVersionContext.Provider, { value: version }, children);
}

export function usePipelineVersion(): 1 | 2 {
  return useContext(PipelineVersionContext);
}
