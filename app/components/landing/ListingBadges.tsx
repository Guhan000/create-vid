// Footer badges render small (about 28px tall). They load lazily (loading="lazy"): without it React preloads them in
// the page head, competing with the hero image. The links are unchanged.

// "Featured on TinyShelf" listing badge. TinyShelf's verifier requires this
// exact link (landing page + ?ref, no rel="nofollow"/"sponsored"/"ugc") on
// the root page for every visitor, so keep it plain and unconditional.
export function TinyShelfBadge(): React.ReactElement {
  return (
    <a href="https://www.tinyshelf.co/?ref=creatvid.com" title="Featured on TinyShelf">
      {/* eslint-disable-next-line @next/next/no-img-element -- external badge, served as-is */}
      <img src="https://www.tinyshelf.co/badge/tinyshelf-badge-dark-f4d1216a.svg" alt="Featured on TinyShelf" width={216} height={64} loading="lazy" decoding="async" className="h-auto w-[95px]" />
    </a>
  );
}

// "Verified on DANG!" listing badge. dang.ai requires a crawlable link back
// for as long as the free listing is active; markup kept as they supplied it.
export function DangBadge(): React.ReactElement {
  return (
    <a href="https://dang.ai" target="_blank" rel="dofollow noopener" style={{ display: "inline-block", textDecoration: "none" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- external badge, served as-is */}
      <img
        src="https://assets.dang.ai/badges/dang-verified-dark.png"
        alt="Verified on DANG!"
        width={260}
        height={94}
        loading="lazy"
        decoding="async"
        className="w-[78px]"
        style={{ display: "block", maxWidth: "100%", height: "auto", border: 0, outline: "none", textDecoration: "none" }}
      />
    </a>
  );
}
