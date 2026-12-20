import type { Metadata } from "next";
import "@/_app/globals.css";

export const metadata: Metadata = {
  title: "Ребаланс",
  description: "Приложение для учёта личного бюджета",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
