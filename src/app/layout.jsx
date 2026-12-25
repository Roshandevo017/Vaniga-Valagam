import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import { Geist, Geist_Mono, Manrope } from "next/font/google";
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
import { RouteProgressBar } from "@/components/ui/RouteProgressBar";
import { BackToTop } from "@/components/ui/BackToTop";
import { FloatingAiChatbotLoader } from "@/components/ai/FloatingAiChatbotLoader";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist-mono",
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

const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
let resolvedMetadataBase;
if (configuredAppUrl) {
  try {
    resolvedMetadataBase = new URL(configuredAppUrl);
  } catch {
    resolvedMetadataBase = undefined;
  }
}

export const metadata = {
  ...(resolvedMetadataBase ? { metadataBase: resolvedMetadataBase } : {}),
  title: "Vaniga Valagam | Emerald Spatial Commerce & Enterprise Operating System",
  description:
    "Unified enterprise retail operating system: high-speed POS billing, multi-branch inventory, CRM, GST compliance, and integrated luxury online storefront.",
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
      className={`${manrope.variable} ${geist.variable} ${geistMono.variable} ${notoMalayalam.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background text-ink antialiased selection:bg-sage selection:text-forest">
        <ThemeProvider>
          <LanguageProvider>
            <FlashNotificationProvider>
              <AuthProvider>
                <MotionProvider>
                  <RouteProgressBar />
                  {children}
                  <BackToTop />
                  <FloatingAiChatbotLoader />
                </MotionProvider>
              </AuthProvider>
            </FlashNotificationProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
