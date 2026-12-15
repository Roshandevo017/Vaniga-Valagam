import localFont from "next/font/local";
import {
  DEFAULT_LANGUAGE,
  DEFAULT_THEME,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  THEME_STORAGE_KEY,
} from "@/lib/i18n/config";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import { FlashNotificationProvider } from "@/components/providers/FlashNotificationProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import "./globals.css";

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
    var t = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    var theme = t === "dark" || t === "light" ? t : ${JSON.stringify(DEFAULT_THEME)};
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    var l = localStorage.getItem(${JSON.stringify(LANGUAGE_STORAGE_KEY)});
    if (${JSON.stringify(SUPPORTED_LANGUAGES.map(({ code }) => code))}.includes(l)) {
      document.documentElement.lang = l;
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang={DEFAULT_LANGUAGE}
      suppressHydrationWarning
      className={notoMalayalam.variable}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background text-ink antialiased">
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
