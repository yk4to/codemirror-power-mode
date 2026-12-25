import { autocompletion, startCompletion } from "@codemirror/autocomplete"
import { javascript } from "@codemirror/lang-javascript"
import { Compartment, EditorSelection, EditorState, type Extension } from "@codemirror/state"
import { oneDark } from "@codemirror/theme-one-dark"
import { EditorView } from "@codemirror/view"
import { afterEach, expect, test, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { powerMode } from "../src/index.js"
import { ParticleLayer } from "../src/particles.js"

let view: EditorView

function setup(extensions: Extension, doc = "") {
  view = new EditorView({ doc, extensions, parent: document.body, selection: { anchor: doc.length } })
  view.focus()
  return view
}

const canvas = () => document.querySelector("canvas.cm-powerMode-canvas")
const shakes = () => view.scrollDOM.getAnimations()
const frames = (n = 3) =>
  new Promise<void>((resolve) => {
    const next = () => (n-- > 0 ? requestAnimationFrame(next) : resolve())
    next()
  })

afterEach(() => {
  view.destroy()
  vi.restoreAllMocks()
})

test("typing shows particles and shakes, then cleans up", async () => {
  setup(powerMode())
  await userEvent.keyboard("a")
  await vi.waitFor(() => expect(canvas()).not.toBeNull())
  expect(shakes()).toHaveLength(1)
  await vi.waitFor(() => expect(canvas()).toBeNull(), 5000)
  expect(shakes()).toHaveLength(0)
  expect(view.state.doc.toString()).toBe("a")
})

test("deleting triggers it, programmatic changes don't", async () => {
  const burst = vi.spyOn(ParticleLayer.prototype, "burst")
  setup(powerMode(), "abc")
  view.dispatch({ changes: { from: 0, insert: "x" } })
  await frames()
  expect(burst).not.toHaveBeenCalled()
  await userEvent.keyboard("{Backspace}")
  await vi.waitFor(() => expect(burst).toHaveBeenCalledOnce())
})

test("bursts at every cursor in the highlighted color", async () => {
  const burst = vi.spyOn(ParticleLayer.prototype, "burst")
  const doc = "let a = 1\nlet b = "
  setup([powerMode(), javascript(), oneDark, EditorState.allowMultipleSelections.of(true)], doc)
  view.dispatch({ selection: EditorSelection.create([EditorSelection.cursor(9), EditorSelection.cursor(doc.length)]) })
  view.dispatch(view.state.replaceSelection("2"), { userEvent: "input.type" })
  await vi.waitFor(() => expect(burst).toHaveBeenCalledTimes(2))
  const [first, second] = burst.mock.calls
  expect(second![1]).toBeGreaterThan(first![1])
  // One Dark's number color, #e5c07b
  expect(first![2]).toBe("rgb(229, 192, 123)")
  expect(second![2]).toBe("rgb(229, 192, 123)")
})

test("shake: 0 only turns shaking off", async () => {
  setup(powerMode({ shake: 0 }))
  await userEvent.keyboard("a")
  await vi.waitFor(() => expect(canvas()).not.toBeNull())
  expect(shakes()).toHaveLength(0)
})

test("honors reduced motion unless told otherwise", async () => {
  const compartment = new Compartment()
  setup(compartment.of(powerMode()))
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList)
  await userEvent.keyboard("a")
  await frames()
  expect(canvas()).toBeNull()
  expect(shakes()).toHaveLength(0)

  view.dispatch({ effects: compartment.reconfigure(powerMode({ ignoreReducedMotion: true })) })
  await userEvent.keyboard("b")
  await vi.waitFor(() => expect(canvas()).not.toBeNull())
})

test("removing the extension stops everything at once", async () => {
  const compartment = new Compartment()
  setup(compartment.of(powerMode()))
  await userEvent.keyboard("a")
  await vi.waitFor(() => expect(canvas()).not.toBeNull())
  view.dispatch({ effects: compartment.reconfigure([]) })
  expect(canvas()).toBeNull()
  expect(shakes()).toHaveLength(0)
})

test("keeps completion tooltips in fixed position", async () => {
  setup([powerMode(), autocompletion({ override: [() => ({ from: 0, options: [{ label: "apple" }] })] })])
  await userEvent.keyboard("a")
  startCompletion(view)
  await vi.waitFor(() => expect(document.querySelector(".cm-tooltip")).not.toBeNull())
  await userEvent.keyboard("p")
  await frames()
  expect(shakes()).toHaveLength(1)
  expect(getComputedStyle(document.querySelector(".cm-tooltip")!).position).toBe("fixed")
})
