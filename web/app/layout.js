import "./layout.css";
import "./site.css";

export const metadata = {
  title: "ООО Боксео — школа бокса",
  description: "Классический бокс, кикбоксинг и ОФП. Запись онлайн.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
