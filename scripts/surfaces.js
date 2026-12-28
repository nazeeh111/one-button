import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { makeRenderer } from '../src/render.js'
const require=createRequire(import.meta.url)
const {createCanvas,Path2D,GlobalFonts}=require('@napi-rs/canvas')
globalThis.Path2D=Path2D
GlobalFonts.registerFromPath('assets/InterVariable.woff2','Inter')
export {createCanvas}
export function surface(w=1600) {
  const canvas=createCanvas(w,Math.round(w*9/16))
  const draw=makeRenderer(canvas,createCanvas)
  return {canvas,draw,save:file=>writeFileSync(file,canvas.toBuffer('image/png'))}
}
