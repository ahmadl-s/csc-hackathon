import Image from "next/image";
import Link from "next/link";

export function Brand({ homeLink = false }: { homeLink?: boolean }) {
  const wordmark = <>
    <Image src="/signal-in-the-noise.svg" alt="" width={34} height={34} className="brand-mark" />
    <span>Signal in the Noise</span>
  </>;

  return homeLink
    ? <Link href="/" className="brand">{wordmark}</Link>
    : <span className="brand">{wordmark}</span>;
}
