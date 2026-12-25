# codemirror-power-mode

[![npm](https://img.shields.io/npm/v/codemirror-power-mode)](https://www.npmjs.com/package/codemirror-power-mode)
[![license](https://img.shields.io/npm/l/codemirror-power-mode)](LICENSE)

Power Mode for [CodeMirror 6](https://codemirror.net/): particles fly and the editor shakes as you type.
Inspired by [code-blast-codemirror](https://github.com/chinchang/code-blast-codemirror) for CodeMirror 5.

![Typing in an editor with the spark and float effects](demo/demo.gif)

## Install

```sh
npm install codemirror-power-mode
```

## Usage

```ts
import { basicSetup, EditorView } from "codemirror"
import { powerMode } from "codemirror-power-mode"

new EditorView({
  extensions: [basicSetup, powerMode({ effect: "float" })],
  parent: document.body,
})
```

## Options

| Option                | Default         | Description                                                                                              |
| --------------------- | --------------- | -------------------------------------------------------------------------------------------------------- |
| `effect`              | `"spark"`       | `"spark"`: squares that fly up and fall. `"float"`: bubbles that scatter and shrink.                     |
| `particles`           | `10`            | Maximum number of particles per cursor and keystroke.                                                    |
| `shake`               | `5`             | Shake distance in pixels. `0` turns shaking off.                                                         |
| `parent`              | `document.body` | Element the canvas is added to. Set it when the editor is in a modal `<dialog>` or a fullscreen element. |
| `ignoreReducedMotion` | `false`         | Run even if the user prefers reduced motion.                                                             |

To toggle it or change options at runtime, put it in a
[`Compartment`](https://codemirror.net/examples/config/#dynamic-configuration):

```ts
const power = new Compartment()
// extensions: [power.of(powerMode())]
view.dispatch({ effects: power.reconfigure([]) })
```

## Behavior

- Runs on typing, pasting, completion and deletion. Undo, programmatic changes and remote edits are ignored.
- Particles take the syntax highlighting color of the text before each cursor.

## Development

```sh
npm install
npm run dev    # demo
npm test       # needs `npx playwright install chromium`, or CHROMIUM_PATH
npm run check  # lint and format check
npm run format # apply fixes
npm run build
```
