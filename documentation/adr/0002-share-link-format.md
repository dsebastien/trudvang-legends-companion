# Share links carry the campaign in the URL fragment, in format 1

A share link holds the whole campaign, so a campaign moves between devices with no file, no server and no account. The link is the address of the app, then `#/share/`, then the payload: `1.` (the format version), then the JSON of the campaign without the draw log of each hero and without the undo steps, compressed with deflate (zlib, RFC 1950, with its checksum) and written in base64url with no padding. The payload sits after the `#`, so the browser never sends it to a server, but it stays in the browser history. Opening a link reads it with the validation of a JSON import, with caps on the payload length and on the unpacked size. A new payload format gets a new version prefix, and later versions of the app must keep reading format 1, as they keep reading old saves and old export files.

New links use format 2 since ADR 0003 (`0003-share-link-format-2.md`); format 1 links keep opening.
