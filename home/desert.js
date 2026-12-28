// العالم الثاني: الجمل في صحرائه، من ملفات موسوعة الحيوانات نفسها (world.js وanimal.js)
import * as THREE from 'three';
import { World } from '../world.js?v=29';
import { loadAnimal } from '../animal.js?v=29';

export async function makeDesert(renderer) {
  const cfg = await (await fetch('animals/camel/animal.json?v=29')).json();
  const pet = await loadAnimal('camel', cfg), w = new World(renderer), mid = new THREE.Vector3(0, 1.12, .25); w.setScene(cfg.scene); w.scene.add(pet.root); w.follow(pet.root, pet.ext, 0);
  pet.root.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) renderer.initTexture(o.material[k]); });
  return {
    scene: w.scene, target: mid, aim: new THREE.Vector3(0, 1.35, .1), fit: .8, dist: 6, lift: .03, yaw: .72, dive: .2, orbit: true, high: .42,
    update(dt, t, cam, px) { pet.update(dt, cam.position); w.update(dt, mid, cam.position); w.sandU.px.value = px; },
    spin() {},
  };
}
