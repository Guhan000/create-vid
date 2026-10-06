// "Featured on TinyShelf" listing badge. TinyShelf's verifier requires this
// exact link (landing page + ?ref, no rel="nofollow"/"sponsored"/"ugc") on
// the root page for every visitor, so keep it plain and unconditional.
export function TinyShelfBadge(): React.ReactElement {
  return (
    <a href="https://www.tinyshelf.co/?ref=creatvid.com" title="Featured on TinyShelf">
      {/* eslint-disable-next-line @next/next/no-img-element -- external badge, served as-is */}
      <img src="https://www.tinyshelf.co/badge/tinyshelf-badge-dark-f4d1216a.svg" alt="Featured on TinyShelf" width={216} height={64} />
    </a>
  );
}
