# Pull planner

A private app for one *Honkai: Star Rail* account. It keeps track of the characters I own, shows which banners are coming, and helps me decide who is worth my jades. It looks like a spaceship: you board it, and its rooms lead to the pages.

![The ship, drawn in fine lines, in front of a dark red nebula](docs/ship.jpg)

![The lobby inside the ship, with doorways to four rooms](docs/lobby.jpg)

![The control room behind the page with all characters, with portraits on its monitors](docs/control-room.jpg)

It runs only on your own computer. There is no account, no server on the internet and no tracking.

> This is an unofficial fan project. It is not connected to HoYoverse or approved by them. *Honkai: Star Rail*, its names, characters and art belong to their owners. This repository contains no game art. The pictures here show the demo, with invented characters drawn by the program itself.

## Try the demo

You need [Node.js](https://nodejs.org) 23.6 or newer.

```sh
npm install
npm run demo
```

Then open http://127.0.0.1:4180. The demo uses invented characters and a temporary folder that is deleted when you stop it with `Ctrl+C`. It downloads nothing and does not use Claude.

## Use it for your own account

```sh
npm install
npm run sync
npm start
```

Then open http://127.0.0.1:4173.

`npm run sync` downloads the character data and the splash art to your computer. The first time takes a few minutes. Run it again after a game update; it then fetches only what is new.

Start with **Quick add** under All characters: click everyone you own. Then fill in your jades, passes and pity under My characters.

## What it does

![The page with all characters; the ones that are owned are in colour](docs/characters.jpg)

- **Upcoming** shows the banners that run now and the ones that are announced, with a countdown for the European server.
- **News** keeps announcements and leaks apart. Every leak has a source and a reliability, and leaks never appear under Upcoming.
- **All characters** and **My characters** hold your roster: eidolons, signature light cones and builds. You can export everything to a file and import it again.
- **Teams** are ones you put together yourself, also with characters you do not own yet.
- **Advice** compares the options for a banner. Ordinary code calculates the odds from your savings and pity. Claude then judges whether the character helps your account.

![Two teams, one with a free place and someone who is not out yet](docs/teams.jpg)

![Advice for an announced character: the odds in a table, then a verdict](docs/advice.jpg)

The advice is a reasoned opinion, not a damage simulation.

## Claude

The odds, your roster and your teams work without Claude. For advice and for looking up news you need [Claude Code](https://code.claude.com/docs), signed in with your own Claude plan. The app does not use an API key, and removes any it finds before it starts Claude.

- Claude runs only when you press a button, and you can cancel it.
- For **advice** it has no tools. It gets your roster, your teams, your savings and the character data.
- For **Update data** it may search and read the web, and nothing else. It is not told what you own or have saved. You see every proposed change with its source, and nothing is saved until you accept it.

## Your data

Everything you enter is stored in the `data/` folder, which git ignores together with the downloaded art. The app makes a backup in `data/backups` before larger changes, such as an import. The server answers only your own computer and refuses requests from other websites.

The app itself connects to the internet only for `npm run sync`, which reads from GitHub. Everything else that goes out goes through Claude, as described above.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Builds the app and starts it |
| `npm run demo` | The same with invented data |
| `npm run sync` | Downloads character data and art |
| `npm run hsr` | Your roster on the command line; without anything else it lists what it can do |
| `npm run dev` | For working on the code, on http://127.0.0.1:5173 |
| `npm test` | Runs the tests |

In this folder you can also simply ask Claude Code about your account, for example "I pulled Kafka". It uses `npm run hsr` for that.

## If something does not work

- **"No characters yet"**: run `npm run sync`, then start the app again.
- **"Port 4173 is already in use"**: the app is already running in another window.
- **No picture for a new character**: the data can be a version behind the game. Drop a picture on the character to add one yourself.
- **No ship, only four links**: the browser cannot draw 3D (WebGL). Everything else works.
- **Animations are not for you**: turn on reduced motion in your system settings, and the app replaces the flights with short fades.

It is built and tested on macOS. It should also run on Windows, but nobody has tried that yet.

## Credits

Character data and splash art come from [StarRailRes](https://github.com/Mar-7th/StarRailRes) and are downloaded by you, not included here. The fonts are [Mona Sans and Hubot Sans](https://github.com/github/mona-sans). The 3D scenes use [Three.js](https://threejs.org).
