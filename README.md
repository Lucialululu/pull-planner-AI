<a id="top"></a>

<div align="center">
  <img src="./docs/img/banner.webp" alt="Pull planner: a starfighter drawn in fine lines drifts in front of a dark red nebula, beside the words Board the ship. See who is worth your jades." width="100%"/>
</div>

# <img src="./public/favicon.svg" alt="" width="34" align="top"/> Pull planner

**Board the ship. See who is worth your jades.**
A roster and pull adviser for *Honkai: Star Rail*, inside a spaceship you can walk around in. It runs only on your own computer.

![Node 23.6+](https://img.shields.io/badge/Node-23.6%2B-f0683a?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0b0807)
![React 19](https://img.shields.io/badge/React-19-b5aba4?style=flat-square&logo=react&logoColor=white&labelColor=0b0807)
![three.js](https://img.shields.io/badge/three.js-ship%20and%20rooms-f0683a?style=flat-square&logo=threedotjs&logoColor=white&labelColor=0b0807)
![GSAP](https://img.shields.io/badge/GSAP-animation-b5aba4?style=flat-square&logo=greensock&logoColor=white&labelColor=0b0807)
![SQLite](https://img.shields.io/badge/SQLite-local%20data-f0683a?style=flat-square&logo=sqlite&logoColor=white&labelColor=0b0807)
![API key: not needed](https://img.shields.io/badge/API%20key-not%20needed-b5aba4?style=flat-square&labelColor=0b0807)

**[Quick start](#quick-start)** · [Look around](#look-around) · [Is this one worth it?](#is-this-one-worth-it) · [In the terminal](#in-the-terminal) · [How it works](#how-it-works) · [Privacy](#privacy) · [Development](#development)

<div align="center">
  <a href="./video/out/pull-planner.mp4"><img src="./video/out/pull-planner.webp" alt="The trailer: boarding the ship, warping into the lobby, ticking off characters, putting a team together, the verdict Skip for Robin • Summeretto, and back out into space" width="100%"/></a>
  <br/><b><a href="./video/out/pull-planner.mp4">Watch the trailer with sound</a></b>
</div>

<div align="center">

| **4 rooms** | **E0 to E6** | **Leaks kept apart** | **0 API keys** |
|:---:|:---:|:---:|:---:|
| one for each part of the app | odds for a new character, a light cone or an eidolon | each with its source and how reliable it is | it uses the Claude plan you already have |

</div>

> [!NOTE]
> The pictures and the trailer show the app in use, with splash art from *Honkai: Star Rail*, © COGNOSPHERE. The art files themselves are not in this repository; `npm run sync` downloads them to your own computer.

## Quick start

You need [Node.js](https://nodejs.org) 23.6 or newer.

**1. Get it**

```sh
git clone https://github.com/Lucialululu/pull-planner-AI.git
cd pull-planner-AI
npm install
```

**2. Download the characters** and their splash art to your own computer. The first time takes a few minutes.

```sh
npm run sync
```

**3. Start it**

```sh
npm start
```

Open <http://127.0.0.1:4173> and press **Board**. Under **All characters**, choose **Quick add** and click everyone you own. Then fill in your jades, passes and pity under **My characters**.

## Look around

<table>
  <tr>
    <td width="50%"><img src="./docs/img/lobby.webp" alt="The lobby: a round window to the stars, and doorways to four rooms"/></td>
    <td width="50%"><img src="./docs/img/observatory.webp" alt="The observatory: a large telescope under a glass dome"/></td>
  </tr>
  <tr>
    <td><b>Walk through the ship.</b> Every doorway in the lobby leads to a room. Scroll down in a room for its page.</td>
    <td><b>Look ahead.</b> The observatory leads to <b>Upcoming</b>: what runs now, what is announced, and how long until then.</td>
  </tr>
  <tr>
    <td><img src="./docs/img/control-room.webp" alt="The control room: a curved desk with a large star map and portraits on the monitors"/></td>
    <td><img src="./docs/img/quarters.webp" alt="The quarters: a bed, a round window, a cat robot and three character posters on the wall"/></td>
  </tr>
  <tr>
    <td><b>Take the controls.</b> The control room leads to <b>All characters</b>.</td>
    <td><b>Make yourself at home.</b> The quarters lead to <b>My characters</b>. The posters are characters you own.</td>
  </tr>
  <tr>
    <td><img src="./docs/img/characters.webp" alt="All characters in a grid; the ones that are owned are in colour"/></td>
    <td><img src="./docs/img/teams.webp" alt="Castorice, Evernight, Cyrene and Hyacine fly into a new team, which is then marked as premium"/></td>
  </tr>
  <tr>
    <td><b>Mark who you own.</b> They light up in colour. Open one to set the eidolon, light cone and build.</td>
    <td><b>Build your teams.</b> Also with characters you do not own yet. Mark a team as premium when it is the one you are saving for.</td>
  </tr>
  <tr>
    <td><img src="./docs/img/news.webp" alt="Official news in a list, each with its date and its source"/></td>
    <td><img src="./docs/img/phone.webp" alt="The lobby, all characters, and Castorice in a narrow window"/></td>
  </tr>
  <tr>
    <td><b>Read the news.</b> Leaks have their own tab, with a source and a reliability. They never appear under Upcoming.</td>
    <td><b>Small windows too.</b> The same ship, laid out for a narrow window.</td>
  </tr>
</table>

| To | Do this |
|---|---|
| Skip the warp or a flight | click, or press Enter or Escape |
| Go to the next character | arrow keys, in all four directions |
| Close a character | Escape, or **Close** |
| Add a missing picture | drop it on the character |
| Move your roster to another computer | export and import under **My characters** |

If movement is not smooth, the app lowers its own detail. If your system asks for reduced motion, the flights become short fades.

<div align="right"><a href="#top">Back to top ↑</a></div>

## Is this one worth it?

<div align="center">
  <img src="./docs/img/advice.webp" alt="Advice about Robin • Summeretto: the verdict Skip, with a score of 30 of 100, the confidence and the reasons" width="100%"/>
</div>

Open someone under **Upcoming** and you see your odds at once: with what you have now, and with what you will have by the end of the banner. **Analyse for my account** then asks Claude whether it is a good idea.

- **The code calculates, Claude judges.** The odds come from ordinary, tested code. Claude gets the numbers and does not make them up.
- **It looks at your account.** It weighs a new character against an eidolon or a light cone for someone you own, and against saving.
- **It knows your teams.** It says whether someone completes a team of yours or makes it better.
- **It says what it does not know.** While the abilities are not published, its confidence stays low.

> [!NOTE]
> The advice is a reasoned opinion, not a damage simulation. The rise of the odds before the guarantee is measured by players, not published by the game.

Advice and **Update data**, which looks for news, need [Claude Code](https://claude.com/claude-code), signed in with a Claude plan. Everything else works without it.

## In the terminal

```sh
npm run hsr                                  # every command
npm run hsr mine                             # who you own
npm run hsr own kafka e1 signature           # you pulled someone
npm run hsr pulls jades 12000 pity 40        # what you have saved
npm run hsr odds ellen                       # only the odds, without Claude
```

Or open Claude Code in this folder and just say it:

> *I pulled Kafka!*
>
> *What are my odds for Ellen?*

<div align="right"><a href="#top">Back to top ↑</a></div>

## How it works

```mermaid
flowchart LR
  A([StarRailRes<br/>on GitHub]) -- npm run sync --> B[(Your computer<br/>characters, art,<br/>roster, teams)]
  B --> C[Odds<br/>tested code]
  B --> D{{Claude Code<br/>your plan}}
  C --> D
  D -- advice --> E[Check the answer]
  W([The web]) -- Update data --> D
  D -- proposals --> R[You accept<br/>or reject]
  R --> B
  C --> S([The ship])
  E --> S
```

- **Answers are checked.** Advice that names an unknown character, or says you own someone you do not, is refused.
- **Nothing is saved behind your back.** Every banner, news item or leak that Claude finds is a proposal with a source, until you accept it.
- **Old advice says so.** It is marked as out of date when your roster, your savings or the character changes.
- **Claude never starts by itself.** Only when you press the button, and you can cancel it.

## Privacy

- Your roster, savings, teams, advice, backups and the art stay in `data/`, which git ignores.
- The server answers only this computer, and refuses requests from other websites.
- For **advice**, Claude gets your roster, teams, savings and the character data. It has no tools: no web, no files.
- For **Update data**, Claude may search and read the web, and nothing else. It is not told what you own or have saved.
- No API key is used. The server removes any it finds before it starts Claude, so nothing can be billed to an API account.

> [!CAUTION]
> `data/` is the only copy of your roster. Use **export** now and then, and keep the file somewhere safe.

## If something does not work

| You see | Do this |
|---|---|
| "No characters yet" | run `npm run sync`, then start the app again |
| "Port 4173 is already in use" | the app is already running in another window |
| A new character is missing or has no picture | the data can be a version behind the game; try `npm run sync` again later |
| Four links instead of a ship | the browser cannot draw 3D; everything else works |

It is built and tested on macOS. It should also run on Windows, but nobody has tried that yet.

<div align="right"><a href="#top">Back to top ↑</a></div>

## Development

```sh
npm run dev         # http://127.0.0.1:5173
npm test
npm run typecheck
```

| Folder | What is in it |
|---|---|
| [`src/scene/`](src/scene/) | the ship, the warp and the rooms: three.js and custom shaders |
| [`src/`](src/) | the pages, animated with GSAP |
| [`server/`](server/) | the server, the adviser and the command line |
| [`shared/`](shared/) | the odds and rates, and what the server and the pages agree on |
| [`video/`](video/) | the trailer: filmed from the app frame by frame, with generated music |
| [`.claude/skills/hsr/`](.claude/skills/hsr/) | how Claude Code should handle your roster |

## Credits

Character data and splash art come from [StarRailRes](https://github.com/Mar-7th/StarRailRes); you download them yourself. The rooms owe a lot to [basement.studio](https://basement.studio); none of their code or assets are used. The fonts are [Mona Sans and Hubot Sans](https://github.com/github/mona-sans).

This is an unofficial fan project. It is not connected to HoYoverse or approved by them. *Honkai: Star Rail*, its names, characters and art are Copyright © COGNOSPHERE. All Rights Reserved. Characters from collaborations belong to their own owners. This project is free and earns nothing.

<div align="right"><a href="#top">Back to top ↑</a></div>
