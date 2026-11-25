// Keeps React working while the browser translates the page.
//
// Google Translate (Chrome, Android Chrome) and Edge's translator replace the
// text nodes React rendered with their own <font> elements. React still holds
// the original nodes, so when it later removes or moves one (a client-side
// navigation, a banner that appears, a toggle that swaps text) the browser
// throws "NotFoundError: Failed to execute 'removeChild' on 'Node': The node to
// be removed is not a child of this node", and the dashboard error boundary can
// replace the page. PostHog showed this mostly on
// /dashboard/billing?notice=no-credits, after the create forms router.push()
// out-of-credits users there, for people browsing in Spanish, Persian, French,
// Portuguese and Indonesian (2026-11-08 → 2026-11-22).
//
// The fix is the one the React team suggests (facebook/react#11538): when the
// node React wants to remove (or insert before) is no longer where React left
// it, skip the DOM call instead of throwing. In a page nobody translated that
// case never happens, so normal rendering is unchanged. Development still logs
// it, so a genuine bug in our own DOM code stays visible.
//
// Installed once from instrumentation-client.ts, before the app hydrates.

type GuardedProto = Node & { __cvTranslationGuard?: true };

function reportSkipped(method: "removeChild" | "insertBefore", node: Node): void {
  if (process.env.NODE_ENV !== "production") {
    console.error(`translation-guard: skipped ${method}; the node is no longer a child of its parent (page translated?)`, node);
  }
}

/** Patches Node.prototype once. Safe to call more than once and on the server (no-op). */
export function installTranslationGuard(): void {
  if (typeof Node !== "function" || !Node.prototype) return;
  const proto = Node.prototype as GuardedProto;
  if (proto.__cvTranslationGuard) return;
  proto.__cvTranslationGuard = true;

  const removeChild = proto.removeChild;
  proto.removeChild = function guardedRemoveChild<T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      reportSkipped("removeChild", child);
      return child;
    }
    return removeChild.call(this, child) as T;
  };

  const insertBefore = proto.insertBefore;
  proto.insertBefore = function guardedInsertBefore<T extends Node>(this: Node, node: T, child: Node | null): T {
    if (child && child.parentNode !== this) {
      reportSkipped("insertBefore", child);
      return node;
    }
    return insertBefore.call(this, node, child) as T;
  };
}
