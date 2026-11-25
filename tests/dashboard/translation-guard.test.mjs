// lib/dom/translation-guard.ts: React's DOM updates must not throw after a
// browser translator swaps nodes out (PostHog issue "NotFoundError: Failed to
// execute 'removeChild'" on /dashboard/billing?notice=no-credits).
// No DOM library is installed, so a minimal Node stand-in reproduces the two
// browser behaviors that matter: removeChild/insertBefore throw NotFoundError
// when the node isn't a child of the parent.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

class FakeNode {
  constructor(name) {
    this.name = name;
    this.parentNode = null;
    this.childNodes = [];
  }
  appendChild(node) {
    return this.insertBefore(node, null);
  }
  removeChild(child) {
    const i = this.childNodes.indexOf(child);
    if (i < 0) throw new Error("NotFoundError: The node to be removed is not a child of this node.");
    this.childNodes.splice(i, 1);
    child.parentNode = null;
    return child;
  }
  insertBefore(node, ref) {
    if (node.parentNode) node.parentNode.removeChild(node);
    const i = ref === null ? this.childNodes.length : this.childNodes.indexOf(ref);
    if (i < 0) throw new Error("NotFoundError: The node before which the new node is to be inserted is not a child of this node.");
    this.childNodes.splice(i, 0, node);
    node.parentNode = this;
    return node;
  }
  /** What Google Translate does: put a <font> where the text node was and detach the original. */
  translate(child) {
    const font = new FakeNode(`font(${child.name})`);
    const i = this.childNodes.indexOf(child);
    this.childNodes.splice(i, 1, font);
    font.parentNode = this;
    child.parentNode = null;
    return font;
  }
}

globalThis.Node = FakeNode;
const errors = [];
const realConsoleError = console.error;
console.error = (...args) => errors.push(args[0]);

try {
  // Before the guard: the browser behavior that crashed the billing page.
  {
    const parent = new FakeNode("div");
    const text = parent.appendChild(new FakeNode("text"));
    parent.translate(text);
    assert.throws(() => parent.removeChild(text), /NotFoundError/);
  }

  const { installTranslationGuard } = await loadScriptModule("lib/dom/translation-guard.ts");
  installTranslationGuard();
  const patchedRemove = FakeNode.prototype.removeChild;
  installTranslationGuard();
  assert.equal(FakeNode.prototype.removeChild, patchedRemove, "installing twice must not wrap twice");

  // Untranslated pages: removeChild and insertBefore behave exactly as before.
  {
    const parent = new FakeNode("div");
    const a = parent.appendChild(new FakeNode("a"));
    const b = parent.appendChild(new FakeNode("b"));
    assert.equal(parent.removeChild(a), a);
    assert.deepEqual(parent.childNodes, [b]);
    const c = new FakeNode("c");
    assert.equal(parent.insertBefore(c, b), c);
    assert.deepEqual(parent.childNodes.map((n) => n.name), ["c", "b"]);
    const d = parent.insertBefore(new FakeNode("d"), null);
    assert.deepEqual(parent.childNodes.map((n) => n.name), ["c", "b", "d"]);
    assert.equal(d.parentNode, parent);
    assert.equal(errors.length, 0, "no warnings on untranslated pages");
  }

  // Translated page: React removes a text node the translator already replaced.
  {
    const parent = new FakeNode("div");
    const text = parent.appendChild(new FakeNode("text"));
    const font = parent.translate(text);
    assert.doesNotThrow(() => parent.removeChild(text));
    assert.deepEqual(parent.childNodes, [font], "the translated node stays; nothing else is touched");
    assert.equal(errors.length, 1, "development logs the skipped call");
  }

  // Translated page: React inserts before a text node the translator replaced.
  {
    const parent = new FakeNode("div");
    const text = parent.appendChild(new FakeNode("text"));
    parent.translate(text);
    const banner = new FakeNode("banner");
    assert.doesNotThrow(() => parent.insertBefore(banner, text));
    assert.equal(errors.length, 2);
  }

  console.log("translation guard: ok");
} finally {
  console.error = realConsoleError;
}
