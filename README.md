# Bingo-Karten-Generator

Schnell startbare **Einzeldatei-Windows-App** (`BingoGenerator.exe`, ~12 MB) zum Erstellen individueller Bingo-Karten – inklusive des **Ugly Christmas Sweater Party**-Designs, 21 gebündelter Offline-Schriftarten und einem leicht erweiterbaren Design-System.

## Schnellstart unter Windows (Einzeldatei-`.exe`)

- **Direkt starten, verschieben oder versenden:** `release\BingoGenerator.exe` (~11,9 MB)
  - Alle 7 Standard-Designs, alle 21 Offline-Schriftarten und die komplette PDF-/PNG-Export-Engine sind direkt in diese **eine einzige `.exe`** eingebettet.
  - Du kannst `BingoGenerator.exe` einfach auf den Desktop ziehen, auf einen USB-Stick kopieren oder als einzelne Datei versenden – ohne Zusatzordner oder DLLs.
- Alternativ über den Starter `BingoGenerator_Starten.bat` im Projektverzeichnis.

## Wo werden eigene Designs gespeichert?

- Eigene Designs (erstellt über **„+ Neu“** oder manuell abgelegt) werden standardmäßig im Ordner **`designs\` direkt neben deiner `BingoGenerator.exe`** gespeichert (z. B. `Desktop\designs\<design-name>\design.json`).
- Falls `BingoGenerator.exe` in einem schreibgeschützten Ordner liegt (z. B. `C:\Program Files`), weicht die App automatisch auf `%APPDATA%\BingoGenerator\designs\` aus.
- In der App wird der **exakte aktive Speicherpfad** direkt unter **„1. Design Auswahl“** angezeigt, und ein Klick auf **„📁 Ordner“** öffnet ihn sofort im Windows Explorer.

## Enthaltene Funktionen

- **Zeilenbasierte Eingabe:** Jede Zeile im Textfeld entspricht einem Bingo-Feld (mit den 16 Ugly-Christmas-Fragen als Startvorlage + `.txt`-Import).
- **Zufallsgenerator & Anzahl der Karten:** 1 bis 200 eindeutige Karten per Klick neu mischbar (`Neu mischen`) + interaktive **Ziehungsliste (Call Sheet)** für den Host.
- **Alle Optionen wie bei myfreebingocards.com:**
  - **Grid Size:** `Auto`, `2×2`, `3×3`, `4×4`, `5×5`, `6×6`
  - **Include free space:** Freifeld mit eigenem Text (z. B. `FREI` / `FREE SPACE`)
  - **Same font size:** Einheitliche Schriftgröße über alle Felder
  - **All on one line:** Text je Feld ohne Zeilenumbruch in einer Zeile
  - **Human bingo:** Platz im unteren Teil jedes Feldes für Namen/Unterschriften (optional mit gestrichelter Namenslinie)
  - **Don't randomize:** Behält die exakte Reihenfolge aus dem Textfeld bei
- **21 Offline-Schriftarten (mit vollständigen Umlauten):** Gruppiert nach *Festlich & Display*, *Klassisch & Edel (Serif)*, *Modern & Klar (Sans-Serif)* und *Handschrift & Retro* – frei wählbar für Titel, Felder und eigene Designs.
- **Überschriften-Wahl:** Mehrzeiliger Kartentitel, Titel-Vorlagen, Schriftart- & Größenwahl, optionale Spaltenüberschriften (`B I N G O`, `X M A S`, …), optionale Fußzeile & Kartennummer.
- **Export & Druck:**
  - **PDF-Export** (`1`, `2` oder `4` Karten pro DIN-A4-/Letter-Seite, optional mit Schnittlinien und Ziehungsliste)
  - **Direktdruck** (Vektor-Druck über den Windows-Druckdialog)
  - **300-DPI PNG-Export** (einzelne Karte oder alle Karten auf einmal in einen Ordner)
  - **Projekt speichern / laden** (`.bingo.json`)

## Entwicklung & Neu-Build

```bash
npm test                 # Unit-Tests ausführen
npm run build:win        # Einzeldatei release/BingoGenerator.exe (~12 MB, benötigt Go)
npm run build:win-electron # Alternativer Electron-Ordner-Build
```
