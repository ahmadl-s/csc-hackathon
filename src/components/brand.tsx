import { AudioLines } from "lucide-react";
import Link from "next/link";

export function Brand({ homeLink = false }: { homeLink?: boolean }) {
  const wordmark = <>
    <span className="brand-mark"><AudioLines aria-hidden="true" size={20} /></span>
    <span>Signal in the Noise</span>
  </>;

  return homeLink
    ? <Link href="/" className="brand">{wordmark}</Link>
    : <span className="brand">{wordmark}</span>;
}
