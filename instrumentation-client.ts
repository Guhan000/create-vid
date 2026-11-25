import { startPostHog } from "@/lib/analytics/posthog-client";
import { installTranslationGuard } from "@/lib/dom/translation-guard";

// Before hydration: browser translation must not crash React's DOM updates.
installTranslationGuard();
startPostHog();
