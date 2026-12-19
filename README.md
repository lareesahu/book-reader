# 书架 / book-reader

A small static reading shelf — no server, no build step. Open the site, pick a book, read.

- `index.html` — shelf: book covers, progress, "continue reading"
- `reader.html?id=<id>` — the reader: page flip, slider, jump to page, table of contents, night mode
- `books.json` — the shelf manifest (one entry per book)
- `books/<file>` — the book files (PDF), optional `<id>.toc.json` (chapter list: `{l, t, p}`)
- `vendor/pdfjs/` — pdf.js 4.10.38, self-hosted (no CDN)

Reading progress and theme are kept in the browser's localStorage; nothing is sent anywhere.

## Add a book

1. Put the PDF in `books/` (e.g. `books/my-book.pdf`).
2. Add an entry to `books.json`:
   ```json
   { "id": "my-book", "title": "书名", "author": "作者", "file": "books/my-book.pdf",
     "type": "pdf", "pages": 320, "color": "#2b3a32", "ink": "#efe7d6", "kicker": "" }
   ```
3. Optional: `books/my-book.toc.json` — `[{"l": 1, "t": "第一章", "p": 1}, ...]`, set `"toc"` on the entry.

## Notes

- pdf.js 4.x is used on purpose: 6.x fails to paint CCITT image-mask scans (blank pages).
- The scanned PDF's margins carry a source watermark; it was redacted page by page before adding.
