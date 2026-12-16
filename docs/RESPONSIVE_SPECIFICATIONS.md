# Responsive Specifications

## Target Breakpoints
- Mobile: `320px`, `375px`, `390px`, `430px` (`20px` public padding, `16px` app padding)
- Tablet: `768px` (`24px` padding)
- Laptop: `1024px` (`40px` public padding, `24px` app padding)
- Desktop: `1280px`, `1440px`, `1920px` (`64px` public padding, `32px` app padding, max-width `1440px`)

## Rules
- Zero horizontal overflow (`overflow-x: clip`)
- Touch targets >= `44px` on mobile
- Pointer-dependent hover/spotlight effects disabled on `(hover: none)`
- Sticky storytelling disabled below `lg` (`1024px`) to preserve natural scrolling
- Desktop 64px rail + 224px contextual sidebar collapses to compact mobile top bar + animated slide-over navigation drawer
- POS switches cleanly from 65:35 desktop split to adaptive stacked/tabbed mobile & tablet touch terminal
