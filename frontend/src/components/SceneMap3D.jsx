import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

export default function SceneMap3D({ objects = [] }) {
  const mountRef = useRef(null)
  const objectGroupRef = useRef(null)
  const [rendererError, setRendererError] = useState(false)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    let renderer
    let observer
    let frame = 0
    let disposed = false
    let resizeHandler

    try {
      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#090609')

      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
      camera.position.set(0, 8, 12)
      camera.lookAt(0, 0, 0)

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
      })

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      mount.appendChild(renderer.domElement)

      scene.add(new THREE.AmbientLight(0xffffff, 1.4))

      const light = new THREE.PointLight(0xff244d, 24, 30)
      light.position.set(0, 6, 3)
      scene.add(light)

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 8),
        new THREE.MeshBasicMaterial({
          color: 0x100a0e,
          side: THREE.DoubleSide,
        })
      )
      floor.rotation.x = -Math.PI / 2
      floor.position.y = -0.06
      scene.add(floor)

      const grid = new THREE.GridHelper(12, 24, 0x7d2039, 0x351522)
      grid.position.y = -0.035
      scene.add(grid)

      const group = new THREE.Group()
      scene.add(group)
      objectGroupRef.current = group

      const resize = () => {
        if (disposed) return

        const width = Math.max(1, mount.clientWidth)
        const height = Math.max(1, mount.clientHeight)

        camera.aspect = width / height
        camera.updateProjectionMatrix()
        renderer.setSize(width, height)
      }

      resize()

      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(resize)
        observer.observe(mount)
      } else {
        resizeHandler = resize
        window.addEventListener('resize', resizeHandler)
      }

      const animate = () => {
        if (disposed) return

        frame = requestAnimationFrame(animate)
        group.rotation.y += 0.0015
        renderer.render(scene, camera)
      }

      animate()
    } catch (error) {
      console.error('WEDNESDAY AI 3D MAP ERROR:', error)

      disposed = true
      if (frame) cancelAnimationFrame(frame)
      observer?.disconnect()

      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler)
      }

      renderer?.dispose()
      renderer?.domElement?.remove()
      objectGroupRef.current = null
      queueMicrotask(() => setRendererError(true))
    }

    return () => {
      disposed = true

      if (frame) cancelAnimationFrame(frame)
      observer?.disconnect()

      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler)
      }

      const group = objectGroupRef.current

      group?.traverse((item) => {
        item.geometry?.dispose()

        if (Array.isArray(item.material)) {
          item.material.forEach((material) => material.dispose())
        } else {
          item.material?.dispose()
        }
      })

      renderer?.dispose()
      renderer?.domElement?.remove()
      objectGroupRef.current = null
    }
  }, [])

  useEffect(() => {
    const group = objectGroupRef.current
    if (!group) return

    while (group.children.length) {
      const item = group.children[0]
      group.remove(item)

      item.traverse?.((child) => {
        child.geometry?.dispose()

        if (Array.isArray(child.material)) {
          child.material.forEach((material) => material.dispose())
        } else {
          child.material?.dispose()
        }
      })
    }

    objects.forEach((item, index) => {
      const x = (item.x + item.w / 2 - 0.5) * 9
      const z = (item.y + item.h / 2 - 0.5) * 6
      const height = 0.55 + Math.min(item.h * 2.2, 1.8)

      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 12),
        new THREE.MeshStandardMaterial({
          color: 0xff3157,
          emissive: 0x8c0928,
          emissiveIntensity: 1.2,
        })
      )

      marker.position.set(x, height, z)
      group.add(marker)

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, height, 6),
        new THREE.MeshBasicMaterial({ color: 0xb82c4c })
      )

      stem.position.set(x, height / 2, z)
      group.add(stem)

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.19, 0.23, 24),
        new THREE.MeshBasicMaterial({
          color: 0xff3157,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.8,
        })
      )

      ring.rotation.x = -Math.PI / 2
      ring.position.set(x, 0.015 + index * 0.001, z)
      group.add(ring)
    })
  }, [objects])

  return (
    <div className="scene-map3d-canvas" ref={mountRef}>
      {rendererError && (
        <div style={{
          minHeight: '180px',
          display: 'grid',
          placeContent: 'center',
          textAlign: 'center',
          color: '#ff718d',
          padding: '20px',
          gap: '8px',
        }}>
          <strong>3D MAP UNAVAILABLE</strong>
          <span style={{ color: '#aaa', fontSize: '12px' }}>
            WebGL could not initialise. Other scene analysis features remain available.
          </span>
        </div>
      )}
    </div>
  )
}
