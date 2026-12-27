# Gmail PDF Exporter

A Chrome extension to save emails as PDF files, one per message.

![Side panel](screenshots/01-side-panel.png)
![Exported PDF](screenshots/02-exported-pdf.png)

## What it does

- Exports the open conversation, or the selected / visible rows of a list
- Can include or skip quoted text
- Lists attachment names (the attachments themselves are not downloaded)

## Install

1. Download this repo (`Code` → `Download ZIP`) and unzip it
2. Open `chrome://extensions` and turn on **Developer mode**
3. Click **Load unpacked** and select the folder

## About the `debugger` permission

It's used to print PDFs without the print dialog. It's a powerful permission, so have a look at the code before installing. Chrome shows a debugging notice while the export runs. Files are saved on your computer and nothing is sent to me.

It reads Gmail's page, so it may break when Google changes it. Not affiliated with Google. Made with AI help, just for fun.

## License

[MIT](LICENSE)
