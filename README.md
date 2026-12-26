# Dawn of the Republic

**v0.4.0** · A single-player historical political simulation where every turn is one month in a fragile republic.

You read the reports on your desk, answer official documents, choose reforms, and try to keep enough of the country on your side to reach the end of your term. Money is short, every group wants something different, and a crisis can end the government early.

The whole game can be played in **English or Simplified Chinese**, and you can switch between them without restarting.

## Scenarios

| Scenario | Short game | Full game | What you are up against |
| --- | ---: | ---: | --- |
| Weimar Germany · 1919 | 18 months | 60 months | Keep the government credible while balancing reparations, jobs, and inflation |
| South Korea · 1960 | 18 months | 48 months | Deal with plots in the army, rural debt, and economic development |
| France · 1848 | 10 months | 51 months | Get through the June crisis, win rural votes, and face a presidential election |
| Colombia · 1948 | 20 months | 29 months | Contain partisan violence in the countryside and keep the Liberals in the election |
| Mexico · 1911 | 16 months | 61 months | Stand between rebelling peasants and plotting generals, and survive the February 1913 coup |

The scenarios start from real situations. People and events are simplified, and some are fictional.

## How to play

1. Select **English** above the title or in the in-game menu.
2. Choose a country, select Short or Full, then press **New game**.
3. Review all pending briefs, and spend political capital on reforms if you wish.
4. End the month and read the newspaper to see the consequences.

Each scenario has one autosave and one manual save, shared by both languages and both game lengths. Starting a new game replaces that scenario's autosave, so save manually first if you want to keep it. Saves stay on your device. The game has no accounts and no server.

## Screens

![Office, documents, economy, policies, factions, newspaper, archive and ending screens](docs/screenshots/phone-overview.jpg)

_These pictures come from an earlier Chinese-language build. The current version can be played in English._

## Technology

- **Engine:** Cocos Creator 3.8.8 with TypeScript
- **Platforms:** one web build for phones and desktop browsers, portrait or landscape, plus an Electron desktop shell
- **Simulation:** economy, factions, policies, events, crises, news, and endings are separate systems, kept apart from the interface
- **Content:** each country is a set of JSON files, so a new scenario is mostly new data rather than new code
- **Translation:** the English text is stored apart from the scenario data, and each scenario's English is downloaded only when needed

## Run it yourself

You need Cocos Creator **3.8.8** and Node.js **24**. There is no hosted version yet, so the game has to be built from source.

To check the simulation without opening the editor:

```sh
npm ci
npm run validate
npm run typecheck
npm test
```

To play, open the project folder in Cocos Creator, open `assets/scenes/Main.scene`, and press Preview.

To make a web build from the command line on macOS:

```sh
/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator --project "$PWD" --build "platform=web-mobile;debug=false;startScene=49a3f6f3-595e-4ba6-95e6-33b20ab1edb3"
```

Then run `npm run verify:web` to check the build, and `npm run serve` to play it at <http://127.0.0.1:8361>.

For the desktop version, make the web build first, then run `npm ci` and `npm run build:mac` inside `desktop/`.

## Project structure

- `assets/scripts/core`: simulation, endings, saves, and language handling
- `assets/scripts/ui` and `assets/scripts/platform`: interface and Cocos integration
- `assets/resources/scenarios`: the scenario list and the data for each country
- `tests` and `tools`: automated tests, balance simulation, and build checks
- `docs`: design notes and historical sources, mostly in Chinese, and the [English style guide](docs/english-style.md)

The original Chinese README is in [README.zh-CN.md](README.zh-CN.md).
