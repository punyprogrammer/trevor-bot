# Theme specification

This theme is based on the [Grok Bot product page](https://grok.com/product/bot). The tokens live in `app/globals.css`, and the component styles live in `components/ui/`.

The look is warm and quiet: an off-white canvas, near-black text, soft rounded cards, and pill-shaped buttons.

## Colors

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--background` | `#F8F8F6` | `#131211` | Page canvas |
| `--foreground` | `#0A0A0A` | `#FCFCFC` | Main text |
| `--muted-foreground` | `#7D8187` | `#9E9E9E` | Secondary text |
| `--card` | `#F2F0EE` | `#181716` | Cards, alerts |
| `--surface` | `#FDFDFC` | `#201F1D` | Inputs and raised controls |
| `--popover` | `#FDFDFC` | `#201F1D` | Menus, dialogs, popovers, toasts |
| `--primary` | `#0A0A0A` | `#FFFFFF` | Primary buttons and selected controls |
| `--primary-foreground` | `#FDFDFC` | `#201F1D` | Text on primary |
| `--secondary` | `#ECEAE7` | `#2B2927` | Secondary buttons and badges |
| `--muted` | `#F2F0EE` | `#201F1D` | Tab lists, skeletons, subtle fills |
| `--accent` | `#ECEAE7` | `#2B2927` | Menu highlights |
| `--border` | `#E9E9E7` | `#2B2927` | Borders and dividers |
| `--input` | `#D4D3CF` | `rgb(255 255 255 / 0.12)` | Form control borders |
| `--ring` | `#0A0A0A` | `#FFFFFF` | Focus rings, shown at 30% |
| `--destructive` | `#CD2834` | `#FC6B83` | Errors and destructive actions |
| `--brand` | `#2C74FF` | `#2C74FF` | Occasional blue accent |
| `--sidebar` | `#F9F8F7` | `#181716` | Sidebar surface |

Chart colors are the same in both modes: `#1084FE`, `#00C972`, `#9159FE`, `#FF6700`, `#00BCA6`.

## Typography

The app uses **Geist** for all text and **Geist Mono** for code. The source page uses `xVf`, a proprietary variable font, and Geist stands in for it.

Use these utilities for page-level text:

| Utility | Size | Weight | Line height | Letter spacing |
| --- | --- | --- | --- | --- |
| `type-hero` | 44–68px | 525 | 1.02 | -0.01em |
| `type-heading-lg` | 36–52px | 525 | 1.05 | -0.01em |
| `type-heading-md` | 28–34px | 525 | 1.15 | -0.01em |
| `type-heading-sm` | 24px | 500 | 1.15 | -0.005em |
| `type-lead` | 18px | 400 | 30px | normal |
| `type-body` | 15px | 400 | 28px | normal |
| `type-body-sm` | 14.5px | 400 | 1.5 | normal |
| `type-label` | 13px | 500 | 20px | normal |

Component titles such as `CardTitle` and `DialogTitle` use weight 525 with -0.005em letter spacing. Buttons, toggles, tabs, and badges use weight 550.

## Radius

| Class | Value | Used for |
| --- | --- | --- |
| `rounded-sm` | 6px | Small accents |
| `rounded-md` | 8px | Menu and select items |
| `rounded-lg` | 12px | Inputs, selects, menus, alerts |
| `rounded-xl` | 20px | Popovers, small cards, drawers |
| `rounded-2xl` | 24px | Dialogs, toasts, command palette |
| `rounded-3xl` | 28px | Cards and empty states |
| `rounded-full` / `rounded-4xl` | Pill | Buttons, toggles, tabs, badges |

## Elevation

| Class | Light | Dark |
| --- | --- | --- |
| `shadow-sm` | `0 1px 2px #0f0d0a0d, 0 2px 8px #0f0d0a0d` | `0 2px 8px #0000002e` |
| `shadow-md`, `shadow-lg` | `0 2px 6px rgb(72 48 12 / 0.03), 0 8px 12px rgb(72 48 12 / 0.03)` | `0 2px 6px #00000059, 0 8px 12px #0000004d` |
| `shadow-xl` | `0 12px 32px #46250008` | `0 12px 32px #00000040` |

Buttons and cards have no shadow.

## Buttons

Every button is a pill with 14px text at weight 550, a 1.4 line height, and -0.2px letter spacing. Color changes take 200ms.

| Variant | Fill | Text | Border | Hover |
| --- | --- | --- | --- | --- |
| `default` | `--primary` | `--primary-foreground` | none | Fill at 90% |
| `outline` | transparent | `--primary` | `--primary` at 12% | `--primary` at 5% |
| `secondary` | `--secondary` | `--secondary-foreground` | none | 5% more foreground |
| `ghost` | transparent | `--primary` | none | `--primary` at 6% |
| `destructive` | `--destructive` at 10% | `--destructive` | none | Fill at 20% |
| `link` | transparent | `--primary` | none | Underline |
| `inverse` | `#FFFFFF` | `#000000` | none | White at 90% |

Use `inverse` on dark media such as video or photos.

| Size | Height | Horizontal padding |
| --- | --- | --- |
| `xs` | 24px | 10px |
| `sm` | 32px | 12px |
| `default` | 36px | 16px |
| `lg` | 40px | 16px |

Icon sizes match these heights: 24, 32, 36, and 40px.

## Other components

- **Form controls:** Inputs, selects, input groups, comboboxes, and OTP slots are 36px tall with a `--surface` fill and 12px corners. Small selects are 32px.
- **Toggles and tabs:** Pill-shaped and 36px tall. The active tab sits on `--surface`.
- **Cards:** `--card` fill with no border, 28px corners, and 24px padding. Small cards use 20px corners and 16px padding.
- **Dialogs:** `--popover` fill, 24px corners, 24px padding, and a footer on `--background`.
- **Navigation menu:** 32px pill triggers in `--primary` at 60%, turning solid on hover.
- **Focus:** A 2px ring in `--ring` at 30%.

## Differences from the source page

- Geist replaces `xVf`, and the source page's `cursorDisplay` wordmark font isn't used.
- The default button height is 36px, matching the source page's hero buttons. The 40px size is available as `lg`.
- `--secondary`, `--accent`, and the dark `--input` value were chosen to fit shadcn's roles.
- Dark mode comes from the source site's CSS. Only light mode was checked on the live page.
