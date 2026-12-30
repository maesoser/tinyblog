# DESIGN.md — Sergio's blog (tinyblog public site)

Approved direction: **Night** (Version 1 from `/feel`). The `/feel` page is the source for every value here.

References: Tarn on sujin.tech leads (grainy warm gradient, headline lens). Maple adds the dark page and warm grain. Hamilton Ulmer adds the quiet reading rows and small tooltips. Take the approach only, never their logo, text or images.

Banned-list exceptions (allowed because the user asked for them, or a reference does it):
- Near-black background with one warm accent (Maple, and the user's own gradient brief).

## Never
- Serif headlines, a cream page background, or a paper section (the user rejected Version 2, "Paper").
- Purple-to-blue gradients, glows or blurry blobs behind content.
- Text over the bright part of the ribbon. Text sits only on the dark part.
- Eyebrows, all-caps labels, numbered lists with no order.
- Anything that pulses, floats or bounces on its own.

## Color
| Token | Value | Used for |
|---|---|---|
| `--ink` | `#07080F` | Page background everywhere, text on orange, text on the lens disc |
| `--cream` | `#FFF0DC` | Body and headline text, lens disc fill |
| `--muted` | `rgba(255,240,220,.64)` | Secondary text, dates, nav links, facts detail |
| `--line` | `rgba(255,240,220,.14)` | Row dividers, section dividers |
| `--orange` | `#FF8F2B` | Primary button, link underline, link and row hover, row arrow |
| `--orange-hover` | `#FFA650` | Primary button hover |
| `--red` | `#E8382C` | Link pressed state only |
| `--blue` | `#1F4BFF` | Ribbon only |
| Ghost button border | `rgba(255,240,220,.32)`, hover `--cream` | Secondary button |
| Ghost hover fill | `rgba(255,240,220,.06)` | Secondary button hover |
| Lens ring | `rgba(255,240,220,.55)`, 1px | Ring around the lens disc |

| `--surface` | `rgba(255,240,220,.05)` | Code blocks, inline code, table header |
| Row hover fill | none | Rows change text color only |

Code highlight colors (posts only): comment `--muted` italic, keyword `--orange`, string and attribute `#9DB4FF`, number and literal `#FFD2A1`, title and section `--cream` weight 600, type `#FF9C8F`, meta `--muted`. No purple, no green.

Contrast: cream on ink about 17:1. Ink on orange about 9:1. Muted on ink above 7:1.

### Ribbon gradient
- Color list, in order: `#07080F`, `#1F4BFF`, `#FFF0DC`, `#FF8F2B`, `#E8382C`, `#07080F`. Blend in OKLab, built into a 512-step lookup texture.
- Shape: ribbon. The band takes 50% of the hero height (half-height `0.25`). The color list runs from the band's top edge to its bottom edge, and both ends are `#07080F`, so both edges fade into the page.
- Band centre: `0.73` of hero height (half-height `0.25`). At 900px and wider the band is thicker and higher: centre `0.70`, half-height `0.28` (about 56% of the height), so the colors sit just under the one-line headline. Wave amplitude `0.06`, with a second wave at 0.3 of that, about 2.2x tighter and 1.9x faster.
- Band thickness varies by 10% along its length.
- Surface: grain. 1 CSS px cells. Each cell shifts which color the pixel picks by ±0.0425 of the list (`g * 0.085`). Sub-LSB dither (±0.5/255) stops banding in the dark parts.
- Movement: the main wave passes in 9 seconds (`phase = 2π·t/9`). The grain stays still.
- One WebGL fragment shader. Canvas resolution is capped at 2x pixel ratio. It pauses when off screen. With reduced motion it draws one still frame (t = 2.2s).

## Type
Font: **Figtree** (closest free match to Tarn's geometric humanist face), weights 300 to 600, regular and italic. Self-hosted in `public/fonts/` (latin and latin-ext subsets, loaded by `public/fonts/figtree.css`, SIL Open Font License). Fallback `system-ui, sans-serif`. Never load fonts from a third-party host.

| Role | Size | Weight | Line height | Tracking | Used for |
|---|---|---|---|---|---|
| Headline | `clamp(44px, 11cqi, 104px)`, two lines. At 900px and wider: `min(96px, 8.4cqi)`, one line (words 0.26em apart) | 300 | 1.02 | −0.035em | Hero headline |
| Lens headline | same | 400 | 1.02 | −0.035em | Text revealed inside the lens |
| Pull quote | `clamp(24px, 2.6cqi, 32px)` | 300 | 1.2 | −0.02em | "How do we build networks that actually serve us?" in the About side column |
| Subheading | `clamp(19px, 3cqi, 24px)` | 400 | 1.45 | −0.005em | Intro sentence under the hero |
| Row title | `clamp(18px, 2.8cqi, 24px)` | 300 | 1.3 | −0.01em | Post titles in lists |
| Post page title | same as Headline, capped at 64px | 300 | 1.1 | −0.03em | Single post `h1` |
| Body | 17px | 400 | 1.7 | 0 | Post and About prose |
| UI | 15px | 500 | 1 | 0 | Nav links, buttons, facts |
| Small | 14px | 500 | 1.4 | 0 | Dates, meta |
| Brand | 18px | 600 | 1 | −0.01em | "Sergio" in the nav |
| Prose h1 / h2 | 32px / 28px | 300 | 1.2 | −0.02em | Headings inside posts |
| Prose h3 / h4 | 22px / 18px | 500 / 600 | 1.2 | −0.02em | Headings inside posts |
| Excerpt | 15px | 400 | 1.6 | 0 | Post excerpt under a row title, muted |

`cqi` means 1% of the width of the page container (`container-type: inline-size` on the page wrapper).
Section headings like "Recent writing" are 15px, weight 500, muted, in sentence case.

## Spacing
Base 8px. Steps used: 4, 8, 12, 16, 24, 32, 40, 48, 56, 72.
- Page side padding: `clamp(24px, 6cqi, 56px)`.
- Nav height: 28px top padding, 28px bottom.
- Headline top: `clamp(80px, 12cqi, 108px)` from the hero top. At 900px and wider: `clamp(72px, 9cqi, 96px)`.
- Hero height: `clamp(540px, 92cqi, 740px)` below 900px container width. At 900px and wider: `clamp(480px, calc(100svh - 240px), 700px)`, so the intro sentence and both buttons are visible without scrolling.
- Between hero and intro: `clamp(32px, 6cqi, 56px)`. Inside intro, 32px between sentence and buttons. Between buttons, 12px.
- Between major sections: `clamp(40px, 7cqi, 72px)`.
- Row padding: 22px top and bottom.
- Facts: 3 columns, 24px gap. One column below 560px container width, 16px gap.
- Reading column for posts: max 680px.

## Radius and shadow
- Buttons: `999px` (pill). Lens disc and ring: `50%`. Code blocks and images: 12px. Inline code: 6px. Inputs: 12px.
- Shadows: none. Depth comes from color and lines only.

## Components
- **Primary button:** 48px high, 24px side padding, orange fill, ink text, 15px/500.
- **Ghost button:** same size, transparent fill, 1px cream border at 32%.
- **Link:** cream text, 1.5px orange underline, 5px offset.
- **Post row (home and /posts):** grid `88px 1fr 24px`, 16px gap, baseline aligned, 1px `--line` divider under each row (and above the first). Date is small and muted. An orange arrow sits in the third column, hidden until hover.
- **Lens:** a cream disc of radius 92px following the pointer, with a second headline in ink on it. On desktop it shows only while the pointer is within 40px of the headline text or of the lens text (the lens text can be wider than the headline), and hides on scroll.
- **Lens on touch (phones):** there is no pointer, so the lens plays one sweep, left to right along the headline, 1.5s after load (radius 64px, 2s, ease-in-out, a slight wave in height). Tapping the headline plays it again. With reduced motion it appears once for 2s in the middle of the headline, with no movement. It is not idle: it plays once and then rests.
- **Hero bottom:** the bottom 24% of the hero fades to `--ink`, so the ribbon never ends in a hard edge, including while it drifts on scroll.
- **Footer:** shared footer shows "Powered by" and an RSS link. On the home page the RSS link is hidden because the social row already has it.
- **Nav:** brand left, links right (Posts, About, Wishlist), muted, cream on hover.

## Motion
| What | Duration | Easing | Details |
|---|---|---|---|
| Buttons and link color | 160ms | `cubic-bezier(.16,1,.3,1)` | Press: scale .97 in 60ms |
| Nav link hover | 160ms | same | Color only |
| Row hover (enter) | 200ms | same | Title moves 4px right and turns orange. Arrow slides in from −8px |
| Row hover (leave) | 120ms | ease-out | Faster than entering |
| Headline entrance | 800ms | `cubic-bezier(.16,1,.3,1)` | Each line rises out of a mask (translateY 105% to 0). 90ms between lines, 80ms initial delay |
| Lens sweep (touch) | 2000ms | ease-in-out cubic | Once after load, and on tap. Radius grows over the first 12%, shrinks over the last 18% |
| Lens | pointer follow lerp 0.22, grow lerp 0.20, shrink lerp 0.35 | | Shrinks faster than it grows. Disc radius 92px |
| Ribbon wave | one wave per 9s | linear | Idle movement. Pauses off screen |
| Ribbon on scroll | tied to scroll | linear | Moves down up to 90px and fades to 30% opacity as the hero scrolls out |

Reduced motion: no headline animation, no scroll drift, ribbon is a still frame, buttons and rows change color instantly, lens snaps to the pointer.
Only the hero uses an entrance animation. Do not fade every section up on scroll.

## Content
Real words from the live site, not to be rewritten:
- Name: Sergio. Tagline: Idealistic Thoughts & Geeky Weekend Projects.
- Hero headline: "Idealistic thoughts". Lens: "Geeky weekend projects".
- Intro: "I architect and secure network infrastructure to build a faster, more resilient internet."
- Facts: Principal Solutions Architect, Cloudflare / Lisbon, after six years in London / Writing, things I build, systems I break.
- Pull quote: "How do we build networks that actually serve us?"
- Section: "Recent writing" with the latest 3 posts, then "View all posts".

## Admin
The admin (`public/admin/*.html`, styled by `public/style.css`) uses the same palette, font and motion as the public site. Dark only, no theme toggle.
- Page background `--ink`. Cards and inputs sit on a lifted ink: `#131419` (cream at 5% over ink), hover and header fills `#1D1D22` (cream at 9%). No shadows. Corner radius 12px (modal 16px), buttons are pills.
- Admin type scale: 12px (hints, mobile nav labels), 13px (small buttons, upload hints), 14px (body text in tables and forms, nav links), 15px (section labels), 16px (page body), 18px (card titles, logo), 32px (page titles). Nothing else.
- Editor toolbar icons use Font Awesome 4.7, self-hosted in `public/fonts/font-awesome/`. EasyMDE's `autoDownloadFontAwesome` is off.
- Page titles: Figtree 300, 32px, −0.03em. Card titles 18px/500. Toasts fade and slide in 160ms. Table headers and section labels are 15px/500 muted, sentence case, no all-caps.
- Primary button: orange fill, ink text. Outline button: transparent, 1px cream at 32%. Danger button: red-tinted fill, text `#FF7A6E`, solid `--red` with ink text on hover.
- Status colors: published `#5FD38D` on `rgba(95,211,141,.14)`, draft `--orange` on `rgba(255,143,43,.14)`, error text `#FF7A6E`.
- Focus: 2px orange outline. Inputs focus with a `rgba(255,143,43,.28)` ring.
- The post editor (EasyMDE) is themed to match: `#131419` fill, cream text, orange links and active toolbar buttons.
- The header and footer template previews in Settings load `site.css`, so they look like the public site.

## Not found page (flashlight)
Used for every unknown URL that asks for HTML (including a missing post). Images, scripts and other non-HTML requests get a plain-text 404. The status is a real 404 and the page is not cached.
- Layout: nav, headline "Page not found" (same type and rise entrance as the hero, no ribbon), one sentence with the missing path in a mono `--surface` chip, two buttons (Back home, Read the writing), then a stage with the three latest posts.
- The page is dark. The stage rows (real links, `--ink` on `--ink`) are invisible except for their divider lines. The flashlight reveals them: a circle of radius 120px that follows the pointer, with a flat `rgba(255,240,220,.05)` tint and a 1px `rgba(255,240,220,.4)` ring. No glow. Lerp 0.22 to follow, 0.2 to grow, 0.35 to shrink, like the hero lens. Hovering a revealed row shifts and colors it as on the home page.
- Touch: there is no pointer, so a flashlight of radius 90px sweeps the stage once (2.6s, 1.2s after load, ease-in-out, a wave in height). Then the stage stays lit (cream titles, muted dates, orange arrows). The hint text changes to "Here is what's nearby."
- Always lit (no flashlight) for: reduced motion on touch, no JavaScript, and keyboard focus on a row (the focused row shows in full). Screen readers read the real links.
- Files: `renderNotFoundPage` in `src/lib/templates.ts`, `notFoundResponse` in `src/routes/public.ts`, styles in `public/site.css`, behavior in `public/notfound.js`.
