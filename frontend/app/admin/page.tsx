import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { AccountPage } from "../account";
import { GalleryHeader } from "../gallery-header";

export const metadata = { title: "Verwaltung | Portfolio-Galerie", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <>
      <GalleryHeader actions={
        <Link className="preview-back" href="/galerie"><ArrowLeft size={17} /> Zur Galerie</Link>
      } />
      <main className="shell management">
        {process.env.GALLERY_DEMO === "1" ? (
          <div className="empty">
            <h1>Verwaltung</h1>
            <p>Die statische Demo zeigt nur die Galerie.</p>
            <Link className="button button-primary" href="/galerie">Galerie öffnen</Link>
          </div>
        ) : <AccountPage target="dashboard" />}
      </main>
    </>
  );
}
