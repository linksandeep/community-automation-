# Community Invite Manager

This local tool helps you prepare WhatsApp community invites from a contact sheet.

## How to use

1. Run `npm run dev` from this folder.
2. Open the local link shown in Terminal.
3. Paste your WhatsApp community invite link.
4. Upload a `.csv`, `.tsv`, or `.txt` file, or paste rows directly.
5. Check invalid or duplicate numbers.
6. Use the invite queue to send each prepared invite message, or export the prepared CSV.

For a normal non-watching server, run `npm start`.

## Terminal commands

```bash
cd ~/Desktop/COMMUNITY
npm run dev
```

If port `3000` is busy, the server automatically tries the next port.

## Old browser-only use

You can still open `index.html` directly in a browser, but Terminal mode is recommended.

1. Open `index.html`.
2. Paste your WhatsApp community invite link.
3. Upload a `.csv`, `.tsv`, or `.txt` file, or paste rows directly.
4. Check invalid or duplicate numbers.
5. Use **Open WhatsApp** to send each invite message, or export the prepared CSV.

Large sheets are shown in fast pages so the browser stays responsive. Export and copy still use the full imported list.

## Sheet format

Use columns like:

```csv
Name,WhatsApp Number
Amit Sharma,9876543210
Priya Mehta,+91 98765 43210
```

Excel files should be saved as CSV before upload.

## Important

WhatsApp does not allow safely force-adding people through an unofficial automation flow. The reliable and consent-friendly method is to send people your community invite link and let them join.
