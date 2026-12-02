# todolist

A todo list that wears your colour.

**Use it: [todo.vvhybe.app](https://todo.vvhybe.app)**

![todolist's icon over its blue waves](public/og.png)

## What it does

- Add a task and it goes on top. Tick it off by its circle or its title, rename it with the pencil (Enter keeps
  the new title, Esc puts the old one back), and let it go with the cross.
- Move a task by the bar down its side: drag it, with a mouse or a finger, or focus it and use the arrow keys,
  Home and End.
- Mark everything done, or open it all again, and clear the done ones in one go. A count says how many are left.
- Eleven colours, from the palette top right. Each brings its own waves, and paints your phone's browser bar to
  match.
- The tasks, their order and the colour are kept in your browser, and nowhere else.
- Night around it by default, paper when your device is in light mode. Installs to a home screen.

## What it kept, and what's new

I first built it in October 2022, in React: a glass list over layered waves, eleven themes from one JSON file,
each a set of CSS custom properties that also swaps the waves and the browser's theme colour, and a palette
button top right that slides the colours out. That's still its signature, along with the bar down each task's
side, the add button that pops out once there's something to add, and the newest task on top.

New since then: moving tasks, by dragging and by keyboard, with the bar for a handle; renaming that can be
called off; a count of what's left; a first visit that isn't an empty list; type that reads in every theme;
keyboard and screen reader use throughout; light mode around it; a rebuild in TypeScript; and tests. The list's
rules are tested on their own, the browser tests drag tasks with a mouse and with a finger, and one measures
every line of text against the waves behind it, in all eleven colours: none falls under 4.5:1.

The 2022 version is still here, untouched, at the [`original`](https://github.com/vvhybe/Todolist/tree/original)
tag.

## Run it

You need Node 24 and pnpm.

```sh
pnpm install
pnpm dev          # http://localhost:5173
```

Check it:

```sh
pnpm check                # lint, types, formatting
pnpm build && pnpm test   # unit tests, then Playwright against the build
```

The themes are `src/themes.json`, each theme's waves `public/waves/<name>.svg`. The social card is drawn in
`assets/og.svg` and rendered with [resvg](https://github.com/linebender/resvg):

```sh
resvg --skip-system-fonts --use-fonts-dir assets/fonts --resources-dir public assets/og.svg public/og.png
```

## Licence

The code is MIT. The app icon and the vvhybe name and mark are not covered, nor are the wave images, which came
with the 2022 version; the fonts are under the SIL Open Font License. The 2022 version at the `original` tag was
published without a licence. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

---

[a vvhybe app](https://vvhybe.com)
