export type PowerModeEffect = "spark" | "float"

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  theta: number
  color: string
  effect: PowerModeEffect
}

const MAX_PARTICLES = 500
const FRAME_MS = 1000 / 60

const random = (min: number, max: number) => min + Math.random() * (max - min)

function createParticle(x: number, y: number, color: string, effect: PowerModeEffect): Particle {
  const base = { x, y, color, effect, alpha: 1, theta: random(0, Math.PI * 2) }
  return effect === "spark"
    ? { ...base, size: random(2, 4), vx: random(-1, 1), vy: random(-3.5, -1.5) }
    : { ...base, size: random(2, 8), vx: random(-3, 3), vy: random(-3, 3) }
}

/** Advance by `t` 60 Hz frames, so speed doesn't depend on the refresh rate. */
function step(p: Particle, t: number) {
  if (p.effect === "spark") {
    p.vy += 0.08 * t
    p.alpha *= 0.96 ** t
  } else {
    const drag = 0.92 ** t
    p.theta += random(-0.5, 0.5) * t
    p.vx = p.vx * drag + Math.sin(p.theta) * 0.1 * t
    p.vy = p.vy * drag + Math.cos(p.theta) * 0.1 * t
    p.size *= 0.96 ** t
  }
  p.x += p.vx * t
  p.y += p.vy * t
}

const isAlive = (p: Particle) => p.alpha > 0.01 && p.size > 0.5

/** A viewport-sized canvas that only exists while particles are alive. */
export class ParticleLayer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D | null
  private readonly win: Window
  private particles: Particle[] = []
  private frame: number | null = null
  private lastTime = 0

  constructor(doc: Document) {
    this.win = doc.defaultView ?? window
    this.canvas = doc.createElement("canvas")
    this.canvas.className = "cm-powerMode-canvas"
    this.canvas.setAttribute("aria-hidden", "true")
    Object.assign(this.canvas.style, {
      position: "fixed",
      top: "0",
      left: "0",
      zIndex: "9999",
      pointerEvents: "none",
    })
    this.ctx = this.canvas.getContext("2d")
  }

  /** `x` and `y` are viewport coordinates. */
  burst(x: number, y: number, color: string, effect: PowerModeEffect, max: number) {
    const count = Math.round(random(max / 2, max))
    for (let i = 0; i < count; i++) this.particles.push(createParticle(x, y, color, effect))
    if (this.particles.length > MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES)
  }

  start(parent: HTMLElement) {
    if (!this.particles.length) return
    if (this.canvas.parentNode !== parent) parent.appendChild(this.canvas)
    if (this.frame === null) {
      this.lastTime = this.win.performance.now()
      this.frame = this.win.requestAnimationFrame(this.tick)
    }
  }

  destroy() {
    if (this.frame !== null) this.win.cancelAnimationFrame(this.frame)
    this.frame = null
    this.particles = []
    this.canvas.remove()
  }

  private readonly tick = (now: number) => {
    // Clamped so that a background tab doesn't resume with a huge jump.
    const t = Math.min(Math.max(now - this.lastTime, 0) / FRAME_MS, 3)
    this.lastTime = now
    for (const p of this.particles) step(p, t)
    this.particles = this.particles.filter(isAlive)
    if (!this.particles.length) return this.destroy()
    this.draw()
    this.frame = this.win.requestAnimationFrame(this.tick)
  }

  private draw() {
    const { canvas, ctx, win } = this
    if (!ctx) return
    const ratio = win.devicePixelRatio || 1
    const width = Math.round(win.innerWidth * ratio)
    const height = Math.round(win.innerHeight * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      canvas.style.width = `${win.innerWidth}px`
      canvas.style.height = `${win.innerHeight}px`
    }

    // Not (0, 0) when an ancestor's transform makes it the containing block.
    const origin = canvas.getBoundingClientRect()
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, win.innerWidth, win.innerHeight)
    for (const p of this.particles) {
      const x = p.x - origin.left
      const y = p.y - origin.top
      ctx.globalAlpha = p.alpha
      ctx.fillStyle = p.color
      if (p.effect === "spark") {
        ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size)
      } else {
        ctx.beginPath()
        ctx.arc(x, y, p.size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}
