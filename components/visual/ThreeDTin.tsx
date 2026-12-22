"use client"

import { useEffect, useRef, useState } from "react"
import { Rotate3D, Pause } from "lucide-react"
import { TinArt } from "./TinArt"

// The still illustration is the default. Only download and run WebGL on request.
export default function ThreeDTin() {
  const mount = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const host = mount.current
    if (!host || !playing) return
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const stop = () => setPlaying(false)
    const fail = () => { setFailed(true); stop() }
    let disposed = false
    let release = () => {}
    media.addEventListener("change", stop)
    const watch = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop() })
    watch.observe(host)
    async function render(node: HTMLDivElement) {
      const [THREE, { RoomEnvironment }] = await Promise.all([
        import("three"), import("three/addons/environments/RoomEnvironment.js"),
      ])
      if (disposed) return
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(38, 1, .1, 20)
      camera.position.set(0, 0, 3.85)
      const can = new THREE.Group()
      scene.add(can)
      const metal = new THREE.MeshStandardMaterial({ roughness: .26, metalness: .94, color: 0xe8f1ed })
      const paint = document.createElement("canvas")
      paint.width = 2048
      paint.height = 800
      const texture = new THREE.CanvasTexture(paint)
      const label = new THREE.MeshStandardMaterial({ map: texture, roughness: .59 })
      const generator = new THREE.PMREMGenerator(renderer)
      const studio = new RoomEnvironment()
      const light = generator.fromScene(studio)
      studio.dispose()
      generator.dispose()
      scene.environment = light.texture
      const meshes: import("three").Mesh[] = []
      let frame = 0
      release = () => {
        cancelAnimationFrame(frame)
        meshes.forEach(mesh => mesh.geometry.dispose())
        metal.dispose()
        label.dispose()
        texture.dispose()
        light.dispose()
        renderer.domElement.removeEventListener("webglcontextlost", fail)
        renderer.dispose()
        renderer.domElement.remove()
      }
      const ctx = paint.getContext("2d")!
      ctx.fillStyle = "#adf3cb"
      ctx.fillRect(0, 0, paint.width, paint.height)
      ctx.fillStyle = ctx.strokeStyle = "#0b392b"
      ctx.textAlign = "center"
      for (const x of [512, 1536]) {
        ctx.font = "144px Anton, Impact, sans-serif"
        ctx.fillText("ESTHETIQUE", x, 225, 640)
        ctx.lineWidth = 3
        for (let i = 0; i < 24; i++) {
          const a = i * Math.PI / 12
          ctx.beginPath()
          ctx.ellipse(x + Math.cos(a) * 95, 457 + Math.sin(a) * 95, 94, 32, a, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.font = "bold 38px sans-serif"
        ctx.fillText("G R O W   K I T", x, 735)
      }
      texture.colorSpace = THREE.SRGBColorSpace
      const add = (geometry: import("three").BufferGeometry, material = metal, y = 0) => {
        const mesh = new THREE.Mesh(geometry, material)
        can.add(mesh)
        meshes.push(mesh)
        mesh.position.y = y
        return mesh
      }
      add(new THREE.CylinderGeometry(.68, .68, 1.72, 96))
      add(new THREE.CylinderGeometry(.685, .685, 1.52, 96, 1, true), label, -.035)
      for (const y of [-.853, .853]) {
        add(new THREE.TorusGeometry(.682, .024, 16, 96), metal, y).rotation.x = Math.PI / 2
      }
      for (const radius of [.6,.52,.32]) {
        add(new THREE.TorusGeometry(radius, .012, 10, 72), metal, .861).rotation.x = Math.PI / 2
      }
      renderer.setSize(620, 620, false)
      renderer.domElement.addEventListener("webglcontextlost", fail)
      node.appendChild(renderer.domElement)
      const start = performance.now()
      function draw(now: number) {
        if (disposed) return
        const angle = (now - start) / 6000 * Math.PI * 2
        can.rotation.set(.24, Math.PI / 2 + angle, -.22, "ZXY")
        renderer.render(scene, camera)
        if (angle >= Math.PI * 2) return stop()
        frame = requestAnimationFrame(draw)
      }
      frame = requestAnimationFrame(draw)
    }
    void render(host).catch(() => { if (!disposed) fail() })
    return () => {
      disposed = true
      media.removeEventListener("change", stop)
      watch.disconnect()
      release()
    }
  }, [playing])

  return <div className="hero-visual">
    <div aria-hidden="true" className="orbit"><span/><span/></div>
    <div aria-hidden="true" className="hero-art" ref={mount}><TinArt /></div>
    {failed ? <span role="status" className="spin-control">3D unavailable</span> :
      <button type="button" className="spin-control" onClick={() => setPlaying(!playing)}>
        {playing ? <Pause aria-hidden="true" size={18}/> : <Rotate3D aria-hidden="true" size={18}/>}
        {playing ? "Stop spin" : "Spin tin"}
      </button>}
  </div>
}
