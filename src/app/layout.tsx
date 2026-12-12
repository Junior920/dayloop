import "./globals.css";
export const metadata = {
  title: "Dayloop — Keep your place. Keep your day.",
  description:
    "Explore remote queues and scheduled appointments for barbers and salons in Ghana.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
