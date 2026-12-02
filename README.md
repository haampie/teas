# Tea Time

A small static site for choosing what to brew from our tea trolley, live at
<https://haampie.github.io/teas/>.

It picks a tea for the time of day (weighted toward newer *Testing* teas and
full tins), includes a click-to-start steep timer, and provides a searchable
index of everything currently in stock.

## Updating `teas.csv`

The catalog is maintained in macOS Numbers and exported to `teas.csv` as
UTF-8 (**File → Export To → CSV…**). Cells are trimmed on load and column
headers are matched case-insensitively.

| Column | Values | Used for |
| --- | --- | --- |
| `Name` | Text | Display title and URL slug |
| `Brand` (or `Sourcer`) | Text | Tea house / supplier |
| `Type` | `Black (Red)`, `Green`, `Oolong (Blue)`, `White`, `Yellow`, `Matcha`, `Infusion` | Category color, filter, and trolley shelf |
| `Origin` | Country or `n.a.` | Origin display and filter (`n.a.` and `/` are hidden) |
| `Theme` | Text | Edition label; `Christmas` auto-enables in December, `Specials*` sits behind the Specials toggle |
| `Daytime` | `Morning`, `Day`, `Evening`, or blank | `Day` and blank appear at any hour; `Morning` (< 11:00) and `Evening` (≥ 17:00) only in their slot |
| `Temp` | e.g. `90℃` | Water temperature |
| `Brew` | e.g. `5 min`, `Whisk` | Steep duration; the first integer powers the clickable timer |
| `Quantity` | `Full`, `Half`, `Quarter`, `Empty` | Tin gauge; `Empty` is hidden, `Full` adds +1 recommendation weight |
| `Collection` | `Core`, `Range`, `Testing` | Recommendation weight (`Testing` +3, `Range` +2, `Core` +1) |
| `Since` | Year | Kept in the spreadsheet for personal tracking (not displayed) |
| `Description` | Text | Tasting notes; blank lines split paragraphs |
| `Additives` | Text | Shown as *Blended with* when present |
| `Aroma Notes` | Comma-separated | Tasting notes and search |
| `Repurchase?` | Text | Kept in the spreadsheet for personal tracking (not displayed) |

Trolley shelf positions are derived from `Type` (and `Theme` / `Name` for
infusions):

- **Top shelf**: Maté (left), Rooibos (center), other Infusions (right)
- **Middle shelf**: Black (Red)
- **Bottom shelf**: Oolong (left), Green (center), White (right)

## Local preview & deployment

No build step or dependencies — serve the directory over HTTP:

```sh
python3 -m http.server 8000
```

Pushing to `main` deploys automatically to GitHub Pages via
`.github/workflows/pages.yml`.
