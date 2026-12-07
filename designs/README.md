# Eigene Bingo-Designs hinzufügen

Alle Designs liegen als einfache JSON-Dateien in diesem `designs/`-Ordner (direkt neben `BingoGenerator.exe`).
Du kannst jederzeit neue Designs auf zwei Arten hinzufügen:

## Variante 1: Direkt in der App (am einfachsten)
Klicke in der App oben bei **Design** auf **„+ Neues Design“**. Dort kannst du Farben, Muster, ein eigenes Hintergrundbild (PNG/JPG/SVG), Banner-Form, Dekoration und Schriftarten auswählen und live in der Vorschau testen. Beim Speichern wird automatisch ein neuer Unterordner hier angelegt.

## Variante 2: Manuell per Ordner / JSON-Datei
1. Erstelle einen neuen Unterordner, z. B. `designs/mein-event/`.
2. Optional: Lege ein eigenes Hintergrundbild hinein, z. B. `background.png`, `background.jpg` oder `background.svg`.
3. Lege eine Datei `design.json` an (siehe Vorlage unten).
4. Klicke in der App auf **„Designs neu laden“** (oder starte die App neu) — dein Design erscheint sofort in der Auswahl!

## Vorlage (`design.json`)

```json
{
  "id": "mein-event",
  "name": "Mein Event Bingo",
  "description": "Kurzbeschreibung für die Design-Auswahl.",
  "order": 10,
  "background": {
    "color": "#1e3a5f",
    "gradientEnd": "#2c5282",
    "image": "background.png",
    "imageOpacity": 1,
    "overlayColor": "#000000",
    "overlayOpacity": 0.15,
    "pattern": "snowflakes",
    "patternColor": "#ffffff",
    "patternOpacity": 0.4
  },
  "banner": {
    "style": "ribbon-3d",
    "fill": "#d79e49",
    "fillEnd": "#c28430",
    "tailFill": "#ad7022",
    "borderColor": "#8c5614",
    "decoration": "holly-left",
    "decorationColor": "#ffffff"
  },
  "title": {
    "font": "festive",
    "fontWeight": "700",
    "color": "#334712",
    "strokeColor": "#f4e39c",
    "strokeWidth": 4,
    "shadow": true
  },
  "grid": {
    "borderColor": "#5a7a75",
    "borderWidth": 3.5,
    "innerBorderWidth": 2.4,
    "borderRadius": 0,
    "shadow": true,
    "columnHeaderBg": "#d79e49",
    "columnHeaderColor": "#334712"
  },
  "cell": {
    "background": "#ffffff",
    "altBackground": "",
    "textColor": "#333333",
    "font": "rounded",
    "fontWeight": "400"
  },
  "freeSpace": {
    "background": "#fdf6e3",
    "textColor": "#334712",
    "starColor": "#d79e49",
    "showStar": true
  },
  "footer": {
    "color": "#ffffff",
    "strokeColor": "rgba(0,0,0,0.5)"
  }
}
```

### Verfügbare Werte
- **`background.pattern`**: `christmas-silhouettes`, `snowflakes`, `confetti`, `stars`, `botanical`, `plaid`, `dots`, `diagonal-stripes`, `none`
- **`banner.style`**: `ribbon-3d`, `rounded-pill`, `classic-frame`, `flat-bar`, `minimal`
- **`banner.decoration`**: `holly-left`, `holly-both`, `snowflakes-corners`, `stars-corners`, `botanical-corners`, `none`
- **`title.font` / `cell.font`**: `bree`, `christmas`, `festive`, `script`, `fredoka`, `pacifico`, `amatic`, `oswald`, `playfair`, `lora`, `merriweather`, `serif`, `rounded`, `poppins`, `quicksand`, `modern`, `friendly`, `condensed`, `patrick`, `caveat`, `typewriter`
