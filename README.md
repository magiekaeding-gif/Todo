# Todo

A minimal to-do list with a dotted, black-and-white look. It runs in the browser, installs on a phone like a normal app, works offline and never sends your data anywhere.

**Live app: https://magiekaeding-gif.github.io/todo/**

## What it looks like

Pure black screen, white lines, dot-matrix numbers. One list: a colored dot on the left, the task title in the middle, and on the right how many days are left ("3d", "today", or a red "−1d" when it is late). At the bottom is a field to add a task and a settings button, always within thumb reach.

## What it does

- **A self-sorting list.** By default the most urgent task is on top: overdue first, then today, then the soonest. Tasks without a due date come last. You can also sort by color, or arrange the list yourself.
- **Quick add.** Type a task and press enter. Tap the field to choose a color and a due date (Today, Tomorrow, +1 week, or any date) before you add it.
- **Swipe to finish.** Swipe a task right to complete it, left to delete it. The row gets shorter and a check or a cross appears. Swipe halfway and let go, or tap the icon.
- **Everything on one page.** Tap a task to see its page: title, color, due date, a note, and subtasks. Subtasks behave like tasks (swipe included), and creating a task with subtasks uses the same page.
- **A Done list that remembers.** Completed tasks move to "Done" with everything they had: note, subtasks, color, due date and the day they were completed. Open a done task to read it, or open it again.
- **Repeating tasks.** Give a task an interval: every 1, 7 or 30 days, or any number of days up to 365. When you complete it, it goes to Done as usual and a fresh copy appears, due that many days after the day you *completed* it (so finishing a weekly task a day late still gives a full week). The new copy starts with all subtasks unticked. A small loop icon marks repeating tasks. Deleting a task or turning repeat off ends the series.
- **Pinned notification (optional).** Show your top 3, 4 or 5 tasks in the notification shade, with their due dates. Tapping it opens the app. It is updated whenever you use the app.
- **Safe by design.** Completing, deleting and clearing can be undone from the message bar. Deleting from a task page needs a hold of 1.5 seconds, so it cannot be mistaken for "Complete".
- **Your own colors.** Change any color, add more, remove some, and set their order (used when sorting by color).
- **Backup.** Export saves one small compressed file with every task, note, subtask and repeat interval; Import restores it.
- **Offline and private.** No account, no tracking and no network requests at all. Everything is stored in your browser.

## Install it

The app is a Progressive Web App (PWA). Nothing is downloaded from an app store.

**Android (Chrome):** open the live app link, tap the ⋮ menu, then **Install app** (or **Add to Home screen**). It then opens full screen from your home screen.

**Desktop (Chrome, Edge, Brave):** open the link and use the install icon in the address bar.

It was built for Android with Chrome and tested in desktop Chrome with simulated touch. Other browsers may work but are untested, including Safari on iPhone.

## How it works

Your tasks live in `localStorage` under the key `todo-v1`. Whatever is loaded is checked first, so damaged data cannot break the app. Clearing the site data in your browser removes your tasks, so use **Export** now and then.

**Backup file.** The file uses short keys and numbers instead of long names, leaves out empty fields, and is then compressed with gzip, so even hundreds of tasks stay in a few kilobytes. Files from Chrome are named `todo-DATE.todo`; in browsers without compression support they are plain `todo-DATE.json`. Import accepts both. A backup replaces the current list, and the import can be undone right afterwards.

**Repeating tasks.** A task with a repeat interval of N creates its next copy at the moment it is completed: same title, note, color, repeat and subtasks (unticked), due date = today + N. The finished one stays in Done with everything it had. Undoing the completion, or opening the done task again, removes the copy, so there are never two of the same task.

**Pinned notification.** A web app cannot run in the background, so the notification is redrawn whenever the app is used: after any change, when you open the app, and when a new day starts. Android lets you swipe it away; it returns the next time you use the app. Dates in it are written out ("Dec 20") rather than "3d", because it is not redrawn at midnight. It needs your permission, which the app asks for when you turn the setting on.

**Dates.** Due dates are calendar days. "3d" means three calendar days from today in your time zone; the numbers update at midnight.

## Privacy

There is no account, no analytics, no tracking code and no network request. Tasks, notes and settings are stored only in your browser on your device. Fonts are bundled with the app. If you turn on the pinned notification, the titles of your top tasks appear in your phone's notification shade (and possibly on the lock screen, depending on your phone's settings).

## Run it yourself

No build step and no dependencies. Serve the folder with any static web server (a service worker needs `http://localhost` or `https://`):

```bash
git clone https://github.com/magiekaeding-gif/todo.git
cd todo
python3 -m http.server 8000
# open http://localhost:8000
```

**Publish your own copy for free with GitHub Pages:** fork or copy the repository, then go to *Settings > Pages*, choose *Deploy from a branch*, branch `main`, folder `/ (root)`. Your app appears at `https://YOUR-NAME.github.io/REPOSITORY-NAME/`.

**Updating:** after changing files, change the version name `V` at the top of `sw.js` (for example `todo-v2`). Phones then download the new files, and the app shows "Update ready. Reload".

**Tests:** the date, sorting and backup code and the saved-data validation have unit tests. With Node.js installed, run `npm test` (no packages needed).

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page structure: main screen, dock, task page, settings page |
| `styles.css` | All styling (outlines, colors, layout, swipe states) |
| `app.js` | The user interface and behavior |
| `lib.js` | Pure helpers: dates, "due in x days", sorting, the backup format |
| `store.js` | The saved state and its validation |
| `swipe.js` | Swipe gestures and press-and-drag reordering |
| `icons.js` | The dotted icon set |
| `sw.js` | Service worker: offline support and caching |
| `manifest.webmanifest` | Install information (name, icons, colors) |
| `icons/` | App icons |
| `fonts/` | Bundled fonts, so the app looks the same offline |
| `tests/` | Unit tests (`npm test`) |
| `docs/` | Design guide |

Plain HTML, CSS and JavaScript (ES modules). The code is commented, starting with the header of each file.

## Design

The look is a minimal dot-matrix style: black background, white lines, red for late and for deleting. It is the same design language as my [Weather](https://github.com/magiekaeding-gif/weather) and [Focus](https://github.com/magiekaeding-gif/Focus) apps. The rules are written down in [docs/DESIGN.md](docs/DESIGN.md).

## About this project

This project was made with AI. The idea, the features, the way it works and every design decision come from the repository owner, [@magiekaeding-gif](https://github.com/magiekaeding-gif), who reviewed a design sheet made by the AI, decided what to change, and directed the build. All code, the design sheet and the documentation were written by **Claude**, an AI assistant from Anthropic, in conversation with the owner. The owner did not write the code by hand, and the code has not been reviewed by an independent developer. The unit tests and a browser test with simulated touch, both run by the AI, cover the main behavior, but the app may still contain mistakes or unhandled cases, and it has not been tried on every phone. Issues and suggestions are welcome.

## Credits and licenses

- Code: [MIT License](LICENSE).
- Fonts: Doto and Space Mono, both under the SIL Open Font License 1.1. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- The visual style is inspired by Nothing's design language. This project is not affiliated with Nothing.
