# A Share Link is a name and a code, and only the code counts

From 1.5.0 a Share Link reads `/s/<name>-<code>`, for example `/s/kitty-vs-the-world-x7k2qp`, where it was `/shared/<uuid>`. The code is six characters from an alphabet without look-alikes, and it alone identifies the Winnie. The name part is the Winnie's current name made readable for an address, and it is decoration: an address with any other name part, an older one included, leads to the address with the current name.

A UUID is ugly to post in a chat, and the name says what a link is before anyone opens it. Names are not unique, so a name alone cannot identify a Winnie. If name and code together were the key, a rename would break every link already posted and every Overlay already pasted into OBS. With the code as the key, a rename changes the address but every old address keeps leading to it.

Since the code alone is the key, its length is all that stands between a stranger and every Winnie: the Shared View is public to whoever has the link, and nothing else hides it. Four characters, about 900,000 codes, can be tried in a day. Six, about 900 million, cannot.

Rejected: name and code together as the key (renames break links); a code of four characters (Winnies become enumerable); keeping the UUID (unreadable).

## Consequences

- Every `/shared/<uuid>` and `/shared/<uuid>/overlay` address keeps working forever through a permanent redirect to the new one, since Overlays in OBS and links in chat history cannot be updated. The UUID stays in the database for that.
- Letters the address can't carry are spelled out (ä as ae, ß as ss) or dropped. A name with nothing left, such as one of emoji or Japanese only, gives an address of the code alone.
- The code is drawn at random and checked for uniqueness; it never changes, so a Share Link still cannot be rotated or revoked.
