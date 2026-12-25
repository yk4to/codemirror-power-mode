import { javascript } from "@codemirror/lang-javascript"
import { Compartment } from "@codemirror/state"
import { oneDark } from "@codemirror/theme-one-dark"
import { basicSetup, EditorView } from "codemirror"
import { powerMode, type PowerModeEffect } from "../src/index.js"

const doc = `// Start typing!
function greet(name) {
  const message = "Hello, " + name
  console.log(message)
  return 42
}
`

const form = document.querySelector("form")!
const compartment = new Compartment()

function currentExtension() {
  const data = new FormData(form)
  if (!data.has("enabled")) return []
  return powerMode({
    effect: data.get("effect") as PowerModeEffect,
    particles: Number(data.get("particles")),
    shake: Number(data.get("shake")),
    ignoreReducedMotion: data.has("ignoreReducedMotion"),
  })
}

const view = new EditorView({
  doc,
  extensions: [basicSetup, javascript(), oneDark, compartment.of(currentExtension())],
  parent: document.querySelector("#editor")!,
})

form.addEventListener("input", () => view.dispatch({ effects: compartment.reconfigure(currentExtension()) }))
view.focus()
