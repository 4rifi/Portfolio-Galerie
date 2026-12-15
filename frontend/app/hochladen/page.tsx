import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { GalleryHeader } from "../gallery-header";
import { AccountPage } from "../account";

export const metadata = { title: "Website hinzufügen | Portfolio-Galerie" };

export default function UploadPage() {
  return (
    <>
      <GalleryHeader actions={
        <Link className="preview-back" href="/galerie"><ArrowLeft size={17} /> Zur Galerie</Link>
      } />
      <main className="shell upload-page">
        <h1>Website hinzufügen</h1>
        {process.env.GALLERY_DEMO === "1" ? (
          <div className="empty">
            <p>In der lokalen Vollversion kannst du deine Website per URL oder als Ordner hinzufügen.</p>
            <a className="button button-primary" href="https://github.com/4rifi/Portfolio-Galerie#lokal-starten">
              Vollversion lokal starten <ArrowUpRight size={16} />
            </a>
          </div>
        ) : <AccountPage target="upload" />}
      </main>
    </>
  );
}
