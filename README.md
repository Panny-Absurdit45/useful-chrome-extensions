# <img src="icon128.png" width="40" align="absmiddle" alt="Icon"> - Useful Chrome Extensions

A handful of small tools inside one Chrome extension. Click the icon to open the side panel, then pick a tab: Palette Maker, Documents, Gemini, Substack or Gmail.

## Features

- **Palette Maker** – pick pixel colors from the screen, keep them in a history, pin the ones you like and sort them into named palettes. *(previously "color picker")*
- **Documents** – scans the open page for PDF, EPUB, MOBI, TXT, DOCX and Google Drive files, and downloads the ones you select. Files you already downloaded are marked.
- **Gemini** – exports the open chat, or several chats at once, to `.md`, `.txt`, `.csv` or `.json`, with or without the original formatting.
- **Substack** – exports the open post to PDF, EPUB, Markdown or plain text. Formatting and links are optional.
- **Gmail** – saves the emails of a conversation, or of a list, as PDF files.

## Usage

### Palette Maker

Press **Pick a Pixel**: the HEX code is copied and added to the history. Click any color to copy it again.

- Press **New palette**, rename it, and drag colors into it. From the history they are copied, between palettes they are moved.
- **PIN** keeps a color in the history when you press **Clear history**. The history is never cleared on its own.
- **Export colors.json** saves all your colors to a file, **Import** adds them back.

![Palette Maker](screenshots/palette-maker.png)

### Documents

1. Open the page with the files and press **Scan page**.
2. Check the files you want and press **Download selected**.

If nothing shows up, expand the sections of the page and scan again. **Clear history** forgets what was downloaded.

![Documents](screenshots/documents.png)

### Gemini

1. Open [Gemini](https://gemini.google.com) with its sidebar visible, then click the **Gemini** tab.
2. Choose the format, then **Download open chat**, or select some chats and press **Download Selected Chats**.

While several chats are being exported, leave that browser tab alone. If you switch browser tab, click **Gemini** again to refresh the list.

![Gemini](screenshots/gemini.png)

### Substack

Open a post, choose the format and press **Download Post**. PDF opens the print dialog, where you pick *Save as PDF*. On paid posts only the part you can see gets exported.

![Substack](screenshots/substack.png)

### Gmail

Open a conversation, or a folder or search, and press **Export to PDF**. If you select some rows, only those are exported. The files end up in `Downloads/Gmail_PDF/`.

![Gmail](screenshots/gmail.png)

## Important notes

- **All sites permission.** Documents and Substack need to read whatever page you're on.
- **`debugger` permission.** Gmail uses it to print PDFs without the print dialog. It's a powerful permission, so have a look at the code before installing. Chrome shows a debugging notice while the export runs.
- Gemini and Gmail read the page itself, so they may break when Google changes it.
- Only download and export what you're allowed to.
- Not affiliated with Google or Substack.

## Privacy and disclosures

- No accounts, no payments, no ads and no telemetry. Nothing is sent to me.
- History and options stay in your browser, and the files are saved on your computer.
- The tools only make the requests they need to get your files and images. Making a Gmail PDF loads the images inside the email, including remote ones.

## Installation

1. Download this repo (`Code` → `Download ZIP`) and unzip it
2. Open `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and select the folder

## Development

Plain JavaScript with no build step. If you want to change something for whatever you need, edit the files, then reload the extension in `chrome://extensions`. Each tool has its own folder, don't remove any of them or the extension might stop working.

## ⚠️ Disclaimer

This extension is still under development: it may have errors and it will change over time.

## License

[MIT](LICENSE) – made by [Panny-Absurdit45](https://github.com/Panny-Absurdit45).