import "./globals.css";
import "./dayloop-v90.css";
import "./design-system.css";

import { cookies } from "next/headers";
import { ThemeProvider } from "@/components/Theme";

export const metadata = {
  title: "Dayloop — Keep your place. Keep your day.",
  description:
    "Explore remote queues and scheduled appointments for barbers and salons in Ghana.",
};

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();

  const initialDark = cookieStore.get("dayloop_theme")?.value === "dark";

  return (
    <html lang="en">
      <body>
        <ThemeProvider initialDark={initialDark}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
