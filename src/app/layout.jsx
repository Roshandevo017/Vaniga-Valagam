import localFont from "next/font/local";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import { FlashNotificationProvider } from "@/components/providers/FlashNotificationProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import "./globals.css";

const plusJakarta = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "200 800",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-italic.woff2",
      weight: "200 800",
      style: "italic",
    },
  ],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
      weight: "100 800",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-italic.woff2",
      weight: "100 800",
      style: "italic",
    },
  ],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const notoMalayalam = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-malayalam",
  display: "swap",
});

export const metadata = {
  title: "Vaniga Valagam | Multi-Tenant SaaS CRM & Retail Management",
  description:
    "Manage your entire retail business in one creative, unified workspace—POS billing, branch inventory, customer CRM, suppliers, employees, and analytics.",
};

const PRE_HYDRATION_THEME_SCRIPT = `
(function() {
  try {
    var t = localStorage.getItem("vaniga-theme");
    if (t === "dark") {
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    } else {
      document.documentElement.classList.remove("dark");
      document.documentElement.style.colorScheme = "light";
    }
    var l = localStorage.getItem("vaniga-language");
    if (l && ["en","ta","hi","ml","te","kn"].indexOf(l) !== -1) {
      document.documentElement.lang = l;
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} ${notoMalayalam.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-surface text-ink antialiased transition-colors duration-150">
        <ThemeProvider>
          <LanguageProvider>
            <FlashNotificationProvider>
              <AuthProvider>
                <MotionProvider>{children}</MotionProvider>
              </AuthProvider>
            </FlashNotificationProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
