# Design guide

The visual language of Todo, written down so the app stays consistent and so new apps in the same style can reuse it. It is plain CSS in `styles.css` and dotted SVG icons in `icons.js`.

## Principles

1. **Black, white, gray.** A black background (good on OLED screens), white for lines and text, gray for secondary text. Red is used only for what is late and for deleting. Everything else that is colorful is the user's own: the color dots on tasks.
2. **Dots instead of strokes.** Numbers and titles of pages use a dot-matrix font, icons are drawn with dots, and the delete button fills a ring of dots.
3. **One list, nothing else.** The main screen shows the list and one field. Details (note, subtasks, color, due date) live one tap away on a single page, never deeper.
4. **One outline rule.** Solid outlines on the main screen and on everything that floats above it: the add field, the buttons, the swiped row and the message bar. Dotted outlines on full pages (task, settings). The list itself has no outlines, only a faint line between rows.
5. **Within thumb reach.** Adding a task and opening the settings are at the bottom of the screen.

## Colors and fonts

| Token | Value | Use in Todo |
| --- | --- | --- |
| Background | `#000000` | Everything |
| White | `#ffffff` | Lines, text, selected buttons |
| Gray | `#9a9a9a` | Secondary text, done tasks, subtask counts |
| Line | `#2a2a2a` | The faint line between list rows |
| Red | `#ff2e36` | Overdue days, the delete cross, the delete button |
| Task colors | red `#ff2e36`, blue `#4a6bff`, green `#7fe08a`, yellow `#ffd23f` by default | Small dots that tag a task. The user can change, add, remove and reorder them |
| Numbers font | Doto Bold | The days-left numbers, page titles |
| Text font | Space Mono 400 and 700 | Titles of tasks, labels, buttons |

## Shapes and sizes

| Item | Value |
| --- | --- |
| Outline | 3 px, 12 px corner radius (10 px for a swiped row) |
| List row | 56 px high, 12 px color dot |
| Touch targets | at least 44 px; the add field and dock buttons are 56 px |
| Hold button | 56 px square with a ring of 24 dots |

## Components

- **List row:** color dot (a dotted ring when there is no color), title, a gray `1/3` when the task has subtasks, and the days left on the right: `3d`, `today`, or a red `−1d`. The whole middle of the row opens the task.
- **Swipe:** dragging a row right makes it shorter from the left and shows a check; dragging left makes it shorter from the right and shows a red cross. Past 45 % of the width the action happens when you let go; a shorter drag leaves the row open so the icon can be tapped; the least snaps back.
- **Dock:** the add field and the settings button, which turns into a white add button while text is typed. Color and due date options appear above it only while the field is in use.
- **Task page:** dotted outlines. Title, colors, due date shortcuts (Today, Tomorrow, +1 week, Date), a note and the subtasks. Subtasks are rows like the list rows. At the bottom: Complete (or Add task, or Open again) and a hold-to-delete button.
- **Repeat row (task page):** chips `Off`, `1d`, `7d`, `30d` and a number field for any other interval, with one sentence below in plain words ("Comes back 7 days after you complete it."). A small gray loop icon in the list marks repeating tasks.
- **Pinned notification:** the top tasks as plain lines (title and written-out due date), silent and sticky; tapping it opens the app.
- **Hold button:** a ring of dots fills while it is held for 1.5 seconds and turns fully red when it is ready; the action happens when the finger is lifted. Letting go early shows the message "Hold the button to delete."
- **Done section:** a gray, collapsible list at the end of the main list, with the completion day on the right and a "Clear done" action.
- **Message bar:** a small solid card with an action word in red (Undo). It sits above the dock, and at the top of the screen while a page is open so it never covers the buttons.
- **Settings:** dotted cards for the order, the colors (each with a color picker, up, down and remove) and the backup.

## Behavior rules

- The list sorts itself; the user never has to arrange it unless they choose "Manual".
- Anything that removes or finishes something can be undone from the message bar instead of asking "are you sure?". The exception is deleting from the task page, which needs a deliberate hold.
- Settings apply immediately. There is no save button.
- Data stays on the device; the backup file is small and complete.

## Starting a new app in this style

Copy these files as the base and replace the content: `index.html` (page skeleton), `styles.css` (the tokens above), `icons.js` (icon helper), `manifest.webmanifest`, `sw.js` (offline shell and versioned cache), the `fonts/` folder, and the update prompt at the bottom of `app.js`. Give every app its own cache name (`V` in `sw.js`) and its own localStorage key prefix (`todo-` here), because apps hosted under the same GitHub account share one browser storage area.
