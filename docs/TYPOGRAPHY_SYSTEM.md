# Typography System

## Font Stack
- **Display & Headings (`--font-display`)**: `Manrope` (via `next/font/google`, weights 500–800) with fallback to `Plus Jakarta Sans Variable`, system-ui.
- **Interface & Body (`--font-sans`)**: `Geist` (via `next/font/google`) with fallback to `Plus Jakarta Sans Variable`, system-ui.
- **Monospace & Codes (`--font-mono`)**: `Geist Mono` (via `next/font/google`) with fallback to `JetBrains Mono Variable`, ui-monospace.
- **Multilingual Support**: Preserves local `Noto Sans Malayalam` (`--font-malayalam`) for `html[lang="ml"]` and crisp rendering across English, Tamil, Hindi, Malayalam, Telugu, and Kannada.

## Scale & Hierarchy
- Marketing Hero: `clamp(3rem, 6vw, 5.5rem)` (`48px–88px`), tight tracking `-0.035em`, line-height `1.04`
- Editorial Display: `4rem` (`64px`)
- Section Heading: `2.5rem–3.5rem` (`40px–56px`), tracking `-0.03em`
- Page Title: `1.875rem–2.25rem` (`30px–36px`), tracking `-0.025em`
- Module Heading: `1.375rem–1.625rem` (`22px–26px`)
- Card Heading: `1rem–1.125rem` (`16px–18px`)
- Body: `0.875rem–1rem` (`14px–16px`), line-height `1.55`
- Supporting / Labels: `0.75rem–0.8125rem` (`12px–13px`)
- Large KPI Values: `2rem–2.75rem` (`32px–44px`), `font-variant-numeric: tabular-nums`
