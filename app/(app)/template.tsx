/** Re-mounts on every navigation, so each page fades up into place. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="st-page">{children}</div>;
}
