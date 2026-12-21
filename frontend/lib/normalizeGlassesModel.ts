import * as THREE from "three";

export function normalizeGlassesModel(
  root: THREE.Object3D,
  targetWidth: number
): void {
  root.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(root);
  let size = bounds.getSize(new THREE.Vector3());

  // Some GLBs put the frame width on Z instead of X.
  if (size.z > size.x * 1.35) {
    root.rotation.y += Math.PI / 2;
    root.updateMatrixWorld(true);
    bounds = new THREE.Box3().setFromObject(root);
    size = bounds.getSize(new THREE.Vector3());
  }

  const center = bounds.getCenter(new THREE.Vector3());
  const scale = targetWidth / (size.x || 1);
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -center.y * scale, -bounds.max.z * scale);
}
