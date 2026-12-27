# <img src="icon128.png" width="40" align="absmiddle" alt="Icon"> - Useful Chrome Extensions

A few small tools in one Chrome extension. Click the icon to open the side panel, then pick a tool.

- **Color Picker**: pick a pixel color from the screen and copy its HEX code
- **Documents**: find and bulk download PDF, EPUB, MOBI, TXT, DOCX and Google Drive files from a page
- **Gemini**: export one or more Gemini chats to `.md`, `.txt`, `.csv` or `.json`
- **Substack**: export the open post to PDF, EPUB, Markdown or plain text
- **Gmail**: export the emails of a conversation or list to PDF

## Screenshots

![Color Picker](screenshots/color-picker.png)
![Documents](screenshots/documents.png)
![Gemini](screenshots/gemini.png)
![Substack](screenshots/substack.png)
![Gmail](screenshots/gmail.png)

## Install

1. Download this repo (`Code` → `Download ZIP`) and unzip it
2. Open `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and select the folder

## About the permissions

- **All sites**: the Documents and Substack tools need to read whatever page you're on
- **`debugger`**: used to print Gmail PDFs without the print dialog. It's a powerful permission, so have a look at the code before installing

Files are saved on your computer and nothing is sent to me.

## Good to know

The Gemini and Gmail tools read the page, so they may break when Google changes it. Only download and export what you're allowed to. Not affiliated with Google or Substack. Made with AI help, just for fun.

## License

[MIT](LICENSE)
