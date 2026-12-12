import Link from "next/link";
import Image from "next/image";
import "./access.css";
export default function Access({ children }: { children: React.ReactNode }) {
  return (
    <main id="home" className="access">
      <div className="wrap">
        <Link className="logo" href="/">
          <Image src="/icon.svg" alt="" width={35} height={35} unoptimized />
          Dayloop
        </Link>
        <div className="accessGrid">
          <div>
            <small>DAYLOOP / ACCOUNT</small>
            <h1>
              Keep your place.
              <br />
              <em>Keep your day.</em>
            </h1>
            <Link href="/">← Back to home</Link>
          </div>
          <section>{children}</section>
        </div>
      </div>
    </main>
  );
}
