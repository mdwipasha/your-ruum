import { OrbitControls, PointerLockControls, useGLTF } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Box3, Color, ExtrudeGeometry, Shape, Vector3 } from 'three';
import type { Group, Material, Mesh, WebGLRenderer } from 'three';
import { DEFAULT_MODEL_URLS, furnitureFootprint, furnitureToScene, roomBounds, roomPointToScene } from '../lib/three-mapping';
import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign } from '../lib/types';

type CameraMode = 'orbit' | 'walk';
interface Props { design: RoomDesign; catalog: FurnitureCatalogItem[]; onScreenshot?: (imageDataUrl: string) => Promise<void> | void; }

class ModelErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function RoomShell({ design }: { design: RoomDesign }) {
  const shape = useMemo(() => { const path = new Shape(); design.room.points.forEach((point, index) => { const scene = roomPointToScene(point); if (index === 0) path.moveTo(scene.x, -scene.z); else path.lineTo(scene.x, -scene.z); }); path.closePath(); return path; }, [design.room.points]);
  const wallGeometry = useMemo(() => new ExtrudeGeometry(shape, { depth: design.room.wallHeight / 100, bevelEnabled: false }), [shape, design.room.wallHeight]);
  useEffect(() => () => wallGeometry.dispose(), [wallGeometry]);
  return <><mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><shapeGeometry args={[shape]} /><meshStandardMaterial color={design.room.floorColor} roughness={0.92} /></mesh><mesh geometry={wallGeometry} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow><meshBasicMaterial attach="material-0" transparent opacity={0} depthWrite={false} /><meshStandardMaterial attach="material-1" color={design.room.wallColor} roughness={0.86} /></mesh></>;
}

function FallbackFurniture({ item, catalogItem }: { item: FurnitureInstance; catalogItem?: FurnitureCatalogItem }) {
  const point = furnitureToScene(item); const size = furnitureFootprint(item, catalogItem);
  return <mesh position={[point.x + size.width / 2, size.height / 2, point.z + size.depth / 2]} rotation={[0, point.rotationY, 0]} castShadow receiveShadow><boxGeometry args={[size.width, size.height, size.depth]} /><meshStandardMaterial color={item.color ?? catalogItem?.color ?? '#8c8178'} roughness={0.72} /></mesh>;
}

function LoadedFurniture({ item, catalogItem, url }: { item: FurnitureInstance; catalogItem?: FurnitureCatalogItem; url: string }) {
  const { scene } = useGLTF(url); const point = furnitureToScene(item); const footprint = furnitureFootprint(item, catalogItem);
  const model = useMemo(() => {
    const clone = scene.clone(true) as Group; clone.traverse((object) => { const mesh = object as Mesh; if (!mesh.isMesh) return; const tint = new Color(item.color ?? catalogItem?.color ?? '#8c8178'); const tintMaterial = (material: Material) => { const next = material.clone(); if ('color' in next && next.color instanceof Color) next.color.lerp(tint, 0.28); return next; }; mesh.material = Array.isArray(mesh.material) ? mesh.material.map(tintMaterial) : tintMaterial(mesh.material); mesh.castShadow = true; mesh.receiveShadow = true; });
    const box = new Box3().setFromObject(clone); const size = box.getSize(new Vector3()); const center = box.getCenter(new Vector3());
    return { clone, offset: [-center.x, -box.min.y, -center.z] as [number, number, number], scale: [footprint.width / Math.max(size.x, 0.001), footprint.height / Math.max(size.y, 0.001), footprint.depth / Math.max(size.z, 0.001)] as [number, number, number] };
  }, [scene, item.color, catalogItem?.color, footprint.width, footprint.height, footprint.depth]);
  return <group position={[point.x + footprint.width / 2, 0, point.z + footprint.depth / 2]} rotation={[0, point.rotationY, 0]} scale={model.scale}><primitive object={model.clone} position={model.offset} /></group>;
}

function FurniturePiece({ item, catalogItem }: { item: FurnitureInstance; catalogItem?: FurnitureCatalogItem }) {
  const url = catalogItem?.model_url || DEFAULT_MODEL_URLS[item.type]; const fallback = <FallbackFurniture item={item} catalogItem={catalogItem} />;
  if (!url) return fallback;
  return <ModelErrorBoundary fallback={fallback}><Suspense fallback={fallback}><LoadedFurniture item={item} catalogItem={catalogItem} url={url} /></Suspense></ModelErrorBoundary>;
}

function WalkCamera({ design }: { design: RoomDesign }) {
  const { camera } = useThree(); const pressed = useRef(new Set<string>()); const bounds = roomBounds(design);
  useEffect(() => { const centerX = (bounds.minX + bounds.maxX) / 2; const centerZ = (bounds.minZ + bounds.maxZ) / 2; camera.position.set(centerX, 1.6, centerZ); const down = (event: KeyboardEvent) => pressed.current.add(event.key.toLowerCase()); const up = (event: KeyboardEvent) => pressed.current.delete(event.key.toLowerCase()); window.addEventListener('keydown', down); window.addEventListener('keyup', up); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); }; }, [camera, bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ]);
  useFrame((_, delta) => { const keys = pressed.current; const forwardAmount = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0); const sideAmount = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0); if (!forwardAmount && !sideAmount) return; const forward = new Vector3(); camera.getWorldDirection(forward); forward.y = 0; forward.normalize(); const right = new Vector3().crossVectors(forward, camera.up).normalize(); const next = camera.position.clone().addScaledVector(forward, forwardAmount * delta * 2.2).addScaledVector(right, sideAmount * delta * 2.2); const margin = 0.28; camera.position.set(Math.max(bounds.minX + margin, Math.min(bounds.maxX - margin, next.x)), 1.6, Math.max(bounds.minZ + margin, Math.min(bounds.maxZ - margin, next.z))); });
  return <PointerLockControls makeDefault />;
}

function CameraControls({ mode, design }: { mode: CameraMode; design: RoomDesign }) {
  const bounds = roomBounds(design); const center: [number, number, number] = [(bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2];
  if (mode === 'walk') return <WalkCamera design={design} />;
  return <OrbitControls makeDefault target={center} minDistance={2} maxDistance={18} maxPolarAngle={Math.PI / 2.02} />;
}

export default function RoomPreview3D({ design, catalog, onScreenshot }: Props) {
  const [mode, setMode] = useState<CameraMode>('orbit'); const [message, setMessage] = useState(''); const renderer = useRef<WebGLRenderer | null>(null); const catalogByType = useMemo(() => new Map(catalog.map((item) => [item.type, item])), [catalog]); const bounds = roomBounds(design); const camera: [number, number, number] = [bounds.maxX + 3.5, Math.max(4.8, bounds.maxZ + 1), bounds.maxZ + 3.5];
  const capture = async () => { if (!renderer.current) return; const image = renderer.current.domElement.toDataURL('image/jpeg', 0.86); await onScreenshot?.(image); setMessage(onScreenshot ? '3D screenshot saved.' : '3D screenshot captured.'); };
  return <section className="relative h-full min-h-[480px] overflow-hidden bg-[#dce7ec]"><Canvas shadows dpr={[1, 2]} camera={{ position: camera, fov: 48 }} gl={{ preserveDrawingBuffer: true, antialias: true }} onCreated={({ gl }) => { renderer.current = gl; }} onPointerDown={() => { if (mode === 'walk') setMessage('Walk mode: click the scene, then use W A S D.'); }}><color attach="background" args={['#dce7ec']} /><ambientLight intensity={1.25} /><directionalLight position={[5, 8, 4]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} /><RoomShell design={design} />{design.furniture.map((item) => <FurniturePiece key={item.id} item={item} catalogItem={catalogByType.get(item.type)} />)}<CameraControls mode={mode} design={design} /></Canvas><div className="absolute left-3 top-3 flex flex-wrap gap-2"><button onClick={() => setMode('orbit')} className={`rounded-lg px-3 py-2 text-xs font-bold shadow ${mode === 'orbit' ? 'bg-ink text-white' : 'bg-white/90 text-ink'}`}>Orbit</button><button onClick={() => setMode('walk')} className={`rounded-lg px-3 py-2 text-xs font-bold shadow ${mode === 'walk' ? 'bg-ink text-white' : 'bg-white/90 text-ink'}`}>Walk around</button>{onScreenshot && <button onClick={() => void capture()} className="rounded-lg bg-terracotta px-3 py-2 text-xs font-bold text-white shadow">Save 3D screenshot</button>}</div>{mode === 'walk' && <p className="absolute bottom-3 left-3 rounded bg-ink/80 px-3 py-2 text-xs text-white">Click scene to look around · W A S D / arrow keys to walk</p>}{message && <p className="absolute bottom-3 right-3 rounded bg-white/90 px-3 py-2 text-xs shadow">{message}</p>}</section>;
}
