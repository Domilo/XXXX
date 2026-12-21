import React, { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
export default function Model({ src, ext, error }) {
  const host = useRef();
  useEffect(() => {
    let alive = true,
      renderer,
      controls,
      observer;
    const scene = new T.Scene(),
      el = host.current;
    async function load() {
      const res = await fetch(src);
      const data = ext === "obj" ? await res.text() : await res.arrayBuffer();
      if (!alive) return;
      const obj =
        ext === "obj"
          ? new OBJLoader().parse(data)
          : new T.Mesh(
              new STLLoader().parse(data),
              new T.MeshStandardMaterial({
                color: 0xcadadf,
                side: T.DoubleSide,
              }),
            );
      const box = new T.Box3().setFromObject(obj);
      const radius = box.getSize(new T.Vector3()).length() / 2;
      if (!radius) throw Error();
      obj.position.sub(box.getCenter(new T.Vector3()));
      scene.add(obj, new T.HemisphereLight(0xffffff, 0x777785, 2.2));
      const light = new T.DirectionalLight(0xfff6e1, 2.6);
      light.position.set(4, 5, 6);
      scene.add(light);
      const camera = new T.PerspectiveCamera(
        45,
        1,
        radius / 1000,
        radius * 100,
      );
      camera.position.set(0.65, 0.45, 2.8).multiplyScalar(radius);
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      el.appendChild(renderer.domElement);
      controls = new OrbitControls(camera, renderer.domElement);
      const draw = () => renderer.render(scene, camera);
      controls.addEventListener("change", draw);
      controls.update();
      observer = new ResizeObserver(() => {
        camera.aspect = el.clientWidth / el.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(el.clientWidth, el.clientHeight);
        draw();
      });
      observer.observe(el);
    }
    load().catch(() => alive && error());
    return () => {
      alive = false;
      observer?.disconnect();
      controls?.dispose();
      renderer?.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        [o.material].flat().forEach((m) => m?.dispose());
      });
    };
  }, []);
  return <div ref={host} style={{ width: "100%", height: "100%" }} />;
}
