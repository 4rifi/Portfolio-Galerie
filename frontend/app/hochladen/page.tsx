import Link from "next/link";
import { UploadForm } from "../upload-form";

export const metadata = { title: "Website hochladen | Portfolio-Galerie" };

export default function UploadPage() {
  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <Link className="wordmark" href="/">Portfolio-Galerie</Link>
          <div className="header-actions">
            <Link className="preview-back" href="/galerie"><span aria-hidden="true">←</span> Zur Galerie</Link>
          </div>
        </div>
      </header>
      <main className="shell upload-page">
        <h1>Website hochladen</h1>
        {process.env.GALLERY_DEMO === "1" ? (
          <div className="empty">
            <p>In der lokalen Vollversion kannst du eigene Website-Ordner veröffentlichen.</p>
            <a className="button button-primary" href="https://github.com/4rifi/Portfolio-Galerie#lokal-starten">Vollversion lokal starten <span aria-hidden="true">↗</span></a>
          </div>
        ) : <UploadForm />}
      </main>
    </>
  );
}
