# Bingo-Karten-Generator

Schnell startbare Windows-Desktop-Anwendung zum Erstellen individueller Bingo-Karten – inklusive des **Ugly Christmas Sweater Party**-Designs und einem leicht erweiterbaren Design-System.

## Schnellstart unter Windows

Starte die Anwendung direkt per Doppelklick auf eine dieser Dateien:

- `release\BingoGenerator-win32-x64\BingoGenerator.exe` *(kann inklusive seines Ordners an einen beliebigen Ort auf Windows kopiert werden, z. B. `C:\Apps\BingoGenerator\`)*
- oder über den Starter `BingoGenerator_Starten.bat` im Projektverzeichnis.

## Enthaltene Funktionen

- **Zeilenbasierte Eingabe**: Jede Zeile im Textfeld entspricht einem Bingo-Feld (mit den 16 Ugly-Christmas-Fragen als direkter Startvorlage + `.txt`-Import).
- **Zufallsgenerator & Anzahl der Karten**: 1 bis 200 eindeutige Karten per Klick neu mischbar (`Neu mischen`) + integrierte **Ziehungsliste (Call Sheet)** für den Host.
- **Alle Optionen wie bei myfreebingocards.com**:
  - **Grid Size**: `Auto`, `2×2`, `3×3`, `4×4`, `5×5`, `6×6`
  - **Include free space**: Freifeld mit eigenem Text (z. B. `FREI` / `FREE SPACE`)
  - **Same font size**: Einheitliche Schriftgröße über alle Felder
  - **All on one line**: Text je Feld ohne Zeilenumbruch in einer Zeile
  - **Human bingo**: Platz im unteren Teil jedes Feldes für Namen/Unterschriften (optional mit gestrichelter Namenslinie)
  - **Don't randomize**: Behält die exakte Reihenfolge aus dem Textfeld bei
- **Überschriften-Wahl**: Mehrzeiliger Kartentitel, Titel-Vorlagen, Schriftart- & Größenwahl, optionale Spaltenüberschriften (`B I N G O`, `X M A S`, …), optionale Fußzeile & Kartennummer.
- **Export & Druck**:
  - **Vektor-PDF** (1, 2 oder 4 Karten pro DIN-A4-/Letter-Seite, optional mit Schnittlinien und Ziehungsliste)
  - **Direktdruck**
  - **300-DPI PNG-Export** (einzelne Karte oder alle Karten auf einmal in einen Ordner)
  - **Projekt speichern / laden** (`.bingo.json`)

## Neue Designs hinzufügen

Alle Designs liegen im Ordner `designs/` direkt neben `BingoGenerator.exe` (7 Vorlagen vorinstalliert, darunter `ugly-christmas`).

1. **In der App**: Klicke auf **„+ Neu“** (oder auf das Stift-Symbol eines bestehenden Designs zum Duplizieren), passe Farben, Vektor-Muster, Banner, Dekoration, Schriftarten oder ein **eigenes Hintergrundbild (PNG/JPG/SVG)** mit Live-Vorschau an und speichere.
2. **Manuell im Ordner**: Lege einen Unterordner in `designs/` mit einer `design.json` (und optionalem Hintergrundbild) an und klicke in der App auf **„Neu laden“**. Eine vollständige Vorlage steht in `designs/README.md`.

## Entwicklung & Neu-Build

```bash
npm test          # Unit-Tests ausführen
npm run build:win # Windows-Executable in release/BingoGenerator-win32-x64/ neu bauen
```
