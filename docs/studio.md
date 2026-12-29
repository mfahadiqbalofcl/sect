# Studio

Studio is a browser editor with live Liquid, schema and field views.

![Sect Studio](images/studio.png)

**Use it online: <https://mfahadiqbalofcl.github.io/sect/>.** Nothing you type is uploaded.

You can also run it yourself:

- **Single file.** Open `sect-studio-1.0.0.html` from the release. It works offline.
- **With the command line.** Run `sect studio` and open <http://127.0.0.1:4173>. You can also save numbered revisions to disk with the **Server** button.

Drafts are stored in your browser. Clearing browser data deletes them, so download the source of anything you want to keep.

Studio edits one file at a time. Use the command line or VS Code for shared `.fields` files. The **Fields** tab is an approximation of the theme editor and does not render your storefront.

## Revisions

Each save goes to `.sect/studio/history/<file>/<revision>/` with its Liquid. If someone saved a newer revision, your save is refused so neither copy is lost. Old revisions are never deleted, so keep an eye on disk use.

## Running it on a network

The server is made for one trusted workspace. It has no user accounts, and everyone with the key can read and change every section.

| Variable | Meaning |
|---|---|
| `SECT_HOST` | Address to listen on. Defaults to `127.0.0.1`. |
| `PORT` | Defaults to `4173` |
| `SECT_DATA` | Folder for saved revisions |
| `SECT_TOKEN` | Access key. Required, with at least 24 characters, for any address other than localhost. |

Put it behind HTTPS. The key is sent with every request, and Sect does not encrypt the connection itself.

```sh
docker build -t sect-studio .
docker run --rm -p 127.0.0.1:4173:4173 -e SECT_TOKEN -v sect-data:/data sect-studio
```
