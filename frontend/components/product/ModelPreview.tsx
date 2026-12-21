"use client";

import { AlertTriangle, Rotate3D } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { normalizeGlassesModel } from "@/lib/normalizeGlassesModel";

function disposeModel(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

export function ModelPreview({
  url,
  label,
  className,
  interactive = true,
  lazy = false,
}: {
  url: string;
  label: string;
  className?: string;
  interactive?: boolean;
  lazy?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const [isVisible, setIsVisible] = useState(!lazy);

  useEffect(() => {
    if (!lazy) {
      setIsVisible(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100px" }
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [lazy]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isVisible) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch (renderError) {
      console.error("Could not initialize the 3D product preview.", renderError);
      setError(true);
      return;
    }

    let disposed = false;
    let model: THREE.Object3D | null = null;
    let animationFrame = 0;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    camera.position.set(0, 0, 3.8);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.className = "block h-full w-full";
    container.appendChild(renderer.domElement);

    const controls = interactive ? new OrbitControls(camera, renderer.domElement) : null;
    if (controls) {
      controls.enableDamping = true;
      controls.minDistance = 1.5;
      controls.maxDistance = 7;
    }
    scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2);
    keyLight.position.set(3, 5, 6);
    scene.add(keyLight);

    function resize() {
      if (!container || disposed) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    function animate() {
      if (disposed) return;
      animationFrame = requestAnimationFrame(animate);
      controls?.update();
      renderer.render(scene, camera);
    }
    if (interactive) animate();
    else renderer.render(scene, camera);

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      url,
      (gltf) => {
        if (disposed) {
          disposeModel(gltf.scene);
          return;
        }
        model = gltf.scene;
        normalizeGlassesModel(model, 1.6);
        scene.add(model);
        if (!interactive) renderer.render(scene, camera);
      },
      undefined,
      (loadError) => {
        if (disposed) return;
        console.error("Could not load 3D product model:", url, loadError);
        setError(true);
      }
    );

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      controls?.dispose();
      if (model) disposeModel(model);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [url, interactive, isVisible]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-cream ${className ?? ""}`}
      role="img"
      aria-label={`${interactive ? "Interactive " : ""}3D preview of ${label}`}
    >
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-clay">
          <AlertTriangle size={20} />
          <span>3D preview unavailable</span>
        </div>
      ) : interactive ? (
        <div className="pointer-events-none absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-full bg-white/80 px-2 py-1 text-xs text-ink/70">
          <Rotate3D size={14} /> Drag to rotate
        </div>
      ) : null}
    </div>
  );
}
