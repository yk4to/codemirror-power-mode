import { combineConfig, type Extension, Facet } from "@codemirror/state"
import { type EditorView, type PluginValue, repositionTooltips, ViewPlugin, type ViewUpdate } from "@codemirror/view"
import { ParticleLayer, type PowerModeEffect } from "./particles.js"

export type { PowerModeEffect }

export interface PowerModeConfig {
  /**
   * `"spark"` throws small squares upwards that fall back down,
   * `"float"` scatters shrinking bubbles. Defaults to `"spark"`.
   */
  effect?: PowerModeEffect
  /** Maximum number of particles per cursor and keystroke. Defaults to 10. */
  particles?: number
  /** Shake distance in pixels, 0 to turn shaking off. Defaults to 5. */
  shake?: number
  /**
   * Element the particle canvas is added to. Set this when the editor is in
   * a modal `<dialog>` or a fullscreen element. Defaults to `document.body`.
   */
  parent?: HTMLElement | null
  /** Run even if the user prefers reduced motion. Defaults to false. */
  ignoreReducedMotion?: boolean
}

const SHAKE_MS = 300
const SHAKE_STEPS = 12

const powerModeConfig = Facet.define<PowerModeConfig, Required<PowerModeConfig>>({
  combine: (configs) =>
    combineConfig<Required<PowerModeConfig>>(configs, {
      effect: "spark",
      particles: 10,
      shake: 5,
      parent: null,
      ignoreReducedMotion: false,
    }),
})

interface Burst {
  x: number
  y: number
  color: string
}

/** Color of the text just before `pos`, which includes syntax highlighting. */
function colorBefore(view: EditorView, pos: number): string {
  const { node, offset } = view.domAtPos(pos, -1)
  const target = node.childNodes[offset - 1] ?? node
  const element = target.nodeType === 1 ? (target as Element) : target.parentElement
  return getComputedStyle(element ?? view.contentDOM).color
}

function measureBursts(view: EditorView): Burst[] {
  const visible = view.scrollDOM.getBoundingClientRect()
  const bursts: Burst[] = []
  for (const { head } of view.state.selection.ranges) {
    const rect = view.coordsAtPos(head)
    if (!rect) continue
    const x = rect.left
    const y = (rect.top + rect.bottom) / 2
    if (x < visible.left || x > visible.right || y < visible.top || y > visible.bottom) continue
    bursts.push({ x, y, color: colorBefore(view, head) })
  }
  return bursts
}

class PowerModePlugin implements PluginValue {
  private readonly layer: ParticleLayer
  private shaking: Animation | null = null

  constructor(private readonly view: EditorView) {
    this.layer = new ParticleLayer(view.dom.ownerDocument)
  }

  update(update: ViewUpdate) {
    // Skips undo, programmatic changes and remote collaborators.
    const typed = update.transactions.some(
      (tr) => tr.docChanged && (tr.isUserEvent("input") || tr.isUserEvent("delete")),
    )
    if (!typed) return
    const config = update.state.facet(powerModeConfig)
    if (!config.ignoreReducedMotion && matchMedia("(prefers-reduced-motion: reduce)").matches) return

    this.view.requestMeasure({
      key: this,
      read: measureBursts,
      write: (bursts, view) => {
        for (const { x, y, color } of bursts) this.layer.burst(x, y, color, config.effect, config.particles)
        this.layer.start(config.parent ?? view.dom.ownerDocument.body)
        if (bursts.length && config.shake > 0) this.shake(config.shake)
      },
    })
  }

  destroy() {
    this.shaking?.cancel()
    this.layer.destroy()
  }

  private shake(distance: number) {
    const keyframes = Array.from({ length: SHAKE_STEPS + 1 }, (_, i) => {
      const magnitude = distance * (1 - i / SHAKE_STEPS)
      const offset = () => `${((Math.random() * 2 - 1) * magnitude).toFixed(2)}px`
      return { translate: `${offset()} ${offset()}` }
    })
    this.shaking?.cancel()
    // Moving view.dom would become the containing block of fixed tooltips.
    this.shaking = this.view.scrollDOM.animate(keyframes, SHAKE_MS)
    // Tooltips may have been placed while the text was displaced.
    this.shaking.onfinish = () => repositionTooltips(this.view)
  }
}

const powerModePlugin = ViewPlugin.fromClass(PowerModePlugin)

/** Particles and screen shake while typing. */
export function powerMode(config: PowerModeConfig = {}): Extension {
  return [powerModeConfig.of(config), powerModePlugin]
}
