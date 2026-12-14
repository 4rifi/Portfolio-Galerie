import Link from "next/link";
import type { ReactNode } from "react";

export function GalleryHeader({ actions, children }: Readonly<{ actions?: ReactNode; children?: ReactNode }>) {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link href="/" className="wordmark">
          <span className="gallery-mark" aria-hidden="true"><span /></span>
          Portfolio-Galerie
        </Link>
        {actions && <div className="header-actions">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
