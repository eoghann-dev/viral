/**
 * The 3D newsroom (T-015; NFR 5): a top-down, flat-shaded placeholder room
 * built from primitives, with one figure per NPC and a records desk. Clicking
 * a figure (or its label) opens that NPC's interview; clicking the desk opens
 * the records desk. Three.js lives only in client/; the engine never sees it.
 *
 * The room is static, so it renders on demand (resize, hover) rather than
 * every frame, which keeps low-end PCs cool. `?fps` in the URL renders every
 * frame and shows the frame rate, for measuring lab PCs.
 */
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  IcosahedronGeometry,
  Material,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  OrthographicCamera,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { GraphicsQuality } from '../ui/graphics';
import { ACCENT, PALETTE } from './palette';

export interface RoomNpc {
  readonly id: string;
  readonly name: string;
  /** Short status under the name, e.g. "2 more questions". */
  readonly detail: string;
}

export interface NewsroomSceneOptions {
  readonly quality: GraphicsQuality;
  readonly npcs: readonly RoomNpc[];
  readonly onNpc: (npcId: string) => void;
  readonly onDesk: () => void;
  /** Render every frame and show the frame rate (for measuring lab PCs). */
  readonly measureFps?: boolean;
}

/** Room size in world units (x across, z toward the camera). */
const ROOM = { width: 14, depth: 9 };
/** World units visible vertically; the camera widens with the viewport. */
const VIEW_HEIGHT = 9.4;
const DESK_ID = '__desk__';

interface Target {
  readonly id: string;
  readonly group: Group;
  readonly ring: Mesh<RingGeometry, MeshLambertMaterial>;
  /** Where the label sits, in world space. */
  readonly anchor: Vector3;
  readonly label: HTMLButtonElement;
}

export class NewsroomScene {
  /** The canvas and its labels; attach it wherever the room should show. */
  readonly element: HTMLElement;
  readonly quality: GraphicsQuality;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private readonly targets: Target[] = [];
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly overlay = document.createElement('div');
  private readonly fpsMeter = document.createElement('p');
  private readonly resizeObserver: ResizeObserver;
  private hovered: Target | undefined;
  private pressed: Target | undefined;
  private frame = 0;
  private disposed = false;

  constructor(private readonly options: NewsroomSceneOptions) {
    this.quality = options.quality;
    const standard = options.quality === 'standard';

    this.element = document.createElement('div');
    this.element.className = 'room';
    this.element.setAttribute('role', 'group');
    this.element.setAttribute('aria-label', 'Newsroom floor');

    // Throws if WebGL cannot start; the caller falls back to the list view.
    this.renderer = new WebGLRenderer({ antialias: standard, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(standard ? Math.min(window.devicePixelRatio, 2) : 0.75);
    this.renderer.shadowMap.enabled = standard;
    this.renderer.setClearColor(PALETTE.floor);
    const canvas = this.renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');

    this.overlay.className = 'room-labels';
    this.fpsMeter.className = 'room-fps';
    this.fpsMeter.hidden = !options.measureFps;
    this.element.append(canvas, this.overlay, this.fpsMeter);

    this.buildRoom(standard);
    this.camera.position.set(0, 14, 9);
    this.camera.lookAt(0, 0.4, 0);

    canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    canvas.addEventListener('pointerleave', () => this.setHovered(undefined));
    canvas.addEventListener('pointerdown', (event) => {
      this.pressed = this.pick(event);
    });
    canvas.addEventListener('pointerup', (event) => {
      const target = this.pick(event);
      if (target && target === this.pressed) this.activate(target);
      this.pressed = undefined;
    });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.element);
    if (options.measureFps) this.loop();
  }

  /** Updates the status line under each NPC's label (e.g. after an interview). */
  updateNpcs(npcs: readonly RoomNpc[]): void {
    for (const npc of npcs) {
      const target = this.targets.find((t) => t.id === npc.id);
      const detail = target?.label.querySelector('.room-label-detail');
      if (detail) detail.textContent = npc.detail;
      target?.label.setAttribute('aria-label', `${npc.name}, ${npc.detail}`);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        (object.geometry as BufferGeometry).dispose();
        const materials: Material[] = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.element.remove();
  }

  // -------------------------------------------------------------------------
  // Building the room

  private buildRoom(shadows: boolean): void {
    const add = (object: Object3D, parent: Object3D = this.scene) => {
      object.traverse((child) => {
        if (child instanceof Mesh) {
          child.castShadow = shadows;
          child.receiveShadow = shadows;
        }
      });
      parent.add(object);
      return object;
    };

    this.scene.add(new AmbientLight(0xffffff, 1.6));
    const sun = new DirectionalLight(0xffffff, 1.8);
    sun.position.set(-4, 12, 6);
    sun.castShadow = shadows;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7 });
    this.scene.add(sun);

    // Floor and two low walls, cut away toward the camera.
    const floor = box(ROOM.width, 0.1, ROOM.depth, PALETTE.floor);
    floor.position.y = -0.05;
    floor.castShadow = false;
    add(floor);
    const backWall = box(ROOM.width, 1.4, 0.3, PALETTE.wall);
    backWall.position.set(0, 0.7, -ROOM.depth / 2);
    add(backWall);
    const sideWall = box(0.3, 1.4, ROOM.depth, PALETTE.wall);
    sideWall.position.set(-ROOM.width / 2, 0.7, 0);
    add(sideWall);

    // Set dressing (not interactive): the editor's table, a corkboard of clippings, a press.
    const table = box(3.2, 0.75, 1.6, PALETTE.wood);
    table.position.set(-1.2, 0.375, -2.6);
    add(table);
    for (const [x, z, w] of [
      [-2.2, -2.7, 0.7],
      [-1, -2.4, 0.6],
      [0, -2.8, 0.8],
    ] as const) {
      const paper = box(w, 0.04, 0.5, PALETTE.paper);
      paper.position.set(x, 0.77, z);
      add(paper);
    }
    const cork = box(3, 0.9, 0.08, PALETTE.wood);
    cork.position.set(-4, 1.05, -ROOM.depth / 2 + 0.2);
    add(cork);
    for (const [x, y] of [
      [-4.9, 1.2],
      [-4.1, 0.95],
      [-3.3, 1.2],
    ] as const) {
      const clipping = box(0.5, 0.35, 0.02, PALETTE.paper);
      clipping.position.set(x, y, -ROOM.depth / 2 + 0.25);
      add(clipping);
    }
    const press = box(1.6, 1.1, 1.2, PALETTE.ink);
    press.position.set(-5.6, 0.55, 3.2);
    add(press);

    // Records desk: a desk, a filing cabinet, and stacks of paper.
    const desk = new Group();
    const top = box(2.6, 0.8, 1.2, PALETTE.wood);
    top.position.y = 0.4;
    const cabinet = box(0.9, 1.3, 0.9, PALETTE.wall);
    cabinet.position.set(1.8, 0.65, -0.1);
    desk.add(top, cabinet);
    for (const [x, h] of [
      [-0.7, 0.25],
      [0.1, 0.4],
    ] as const) {
      const stack = box(0.6, h, 0.45, PALETTE.paper);
      stack.position.set(x, 0.8 + h / 2, 0);
      desk.add(stack);
    }
    desk.position.set(4.3, 0, -2.6);
    add(desk);
    this.addTarget(
      DESK_ID,
      desk,
      1.75,
      new Vector3(4.75, 1.7, -2.6),
      'Records desk',
      'Request documents',
      'Records desk',
      0.45,
    );

    // One figure per NPC, spread across the floor.
    this.options.npcs.forEach((npc, i) => {
      const figure = new Group();
      const body = new Mesh(new CylinderGeometry(0.32, 0.45, 1.05, 6), flat(PALETTE.ink));
      body.position.y = 0.525;
      const head = new Mesh(new IcosahedronGeometry(0.3, 0), flat(PALETTE.skin));
      head.position.y = 1.35;
      figure.add(body, head);
      const [x, z] = npcSpot(i, this.options.npcs.length);
      figure.position.set(x, 0, z);
      figure.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.4;
      add(figure);
      this.addTarget(
        npc.id,
        figure,
        0.75,
        new Vector3(x, 1.8, z),
        shortName(npc.name),
        npc.detail,
        npc.name,
      );
    });
  }

  private addTarget(
    id: string,
    group: Group,
    radius: number,
    anchor: Vector3,
    name: string,
    detail: string,
    /** Accessible name: the full name when the label shows a short one. */
    fullName: string,
    /** Moves the ring along x from the group's origin (the desk is off-centre). */
    ringOffsetX = 0,
  ): void {
    const ring = new Mesh(
      new RingGeometry(radius - 0.12, radius, 24),
      new MeshLambertMaterial({
        color: ACCENT,
        emissive: new Color(ACCENT),
        emissiveIntensity: 0.25,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(group.position.x + ringOffsetX, 0.02, group.position.z);
    this.scene.add(ring);

    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'room-label';
    label.setAttribute('aria-label', `${fullName}, ${detail}`);
    const title = document.createElement('span');
    title.className = 'room-label-name';
    title.textContent = name;
    const sub = document.createElement('span');
    sub.className = 'room-label-detail';
    sub.textContent = detail;
    label.append(title, sub);
    const target: Target = { id, group, ring, anchor, label };
    label.addEventListener('click', () => this.activate(target));
    label.addEventListener('pointerenter', () => this.setHovered(target));
    label.addEventListener('pointerleave', () => this.setHovered(undefined));
    label.addEventListener('focus', () => this.setHovered(target));
    label.addEventListener('blur', () => this.setHovered(undefined));
    this.overlay.append(label);
    this.targets.push(target);
  }

  // -------------------------------------------------------------------------
  // Interaction and rendering

  private pick(event: PointerEvent): Target | undefined {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(
      this.targets.flatMap((t) => [t.group, t.ring]),
      true,
    )[0];
    if (!hit) return undefined;
    return this.targets.find((t) => {
      let node: Object3D | null = hit.object;
      while (node) {
        if (node === t.group || node === t.ring) return true;
        node = node.parent;
      }
      return false;
    });
  }

  private onPointerMove(event: PointerEvent): void {
    this.setHovered(this.pick(event));
  }

  private setHovered(target: Target | undefined): void {
    if (target === this.hovered) return;
    if (this.hovered) {
      this.hovered.ring.material.emissiveIntensity = 0.25;
      this.hovered.ring.scale.setScalar(1);
      this.hovered.label.classList.remove('hover');
    }
    this.hovered = target;
    if (target) {
      target.ring.material.emissiveIntensity = 0.9;
      target.ring.scale.setScalar(1.12);
      target.label.classList.add('hover');
    }
    this.renderer.domElement.style.cursor = target ? 'pointer' : '';
    this.render();
  }

  private activate(target: Target): void {
    if (target.id === DESK_ID) this.options.onDesk();
    else this.options.onNpc(target.id);
  }

  private resize(): void {
    const width = this.element.clientWidth;
    const height = this.element.clientHeight;
    if (width === 0 || height === 0) return;
    const aspect = width / height;
    // Fit the whole room: keep VIEW_HEIGHT, but widen the view when the viewport is narrow.
    const halfHeight = Math.max(VIEW_HEIGHT, (ROOM.width + 1) / aspect) / 2;
    Object.assign(this.camera, {
      left: -halfHeight * aspect,
      right: halfHeight * aspect,
      top: halfHeight,
      bottom: -halfHeight,
    });
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.render();
  }

  private render(): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  /** Keeps each HTML label over its object. */
  private placeLabels(): void {
    const projected = new Vector3();
    for (const target of this.targets) {
      projected.copy(target.anchor).project(this.camera);
      target.label.style.left = `${((projected.x + 1) / 2) * 100}%`;
      target.label.style.top = `${((1 - projected.y) / 2) * 100}%`;
    }
  }

  /** `?fps`: render every frame and report the frame rate twice a second. */
  private loop(): void {
    let frames = 0;
    let since = performance.now();
    const step = (now: number) => {
      if (this.disposed) return;
      this.renderer.render(this.scene, this.camera);
      frames += 1;
      if (now - since >= 500) {
        const fps = (frames * 1000) / (now - since);
        this.fpsMeter.textContent = `${fps.toFixed(0)} fps · ${this.quality} graphics`;
        this.fpsMeter.dataset['fps'] = fps.toFixed(1);
        frames = 0;
        since = now;
      }
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
}

function flat(color: number): MeshLambertMaterial {
  return new MeshLambertMaterial({ color, flatShading: true });
}

function box(width: number, height: number, depth: number, color: number): Mesh {
  return new Mesh(new BoxGeometry(width, height, depth), flat(color));
}

/** The label's short form: the name before the role ("Mang Berto, sari-sari store owner" → "Mang Berto"). */
function shortName(name: string): string {
  return name.split(',')[0]?.trim() || name;
}

/** Floor spots for up to six NPCs, spread across the front and middle of the room. */
function npcSpot(index: number, count: number): [number, number] {
  const layouts: Record<number, [number, number][]> = {
    1: [[0, 1.4]],
    2: [
      [-2.5, 1.4],
      [2, 1.4],
    ],
    3: [
      [-3.8, 1],
      [-0.6, 2.2],
      [2.6, 1],
    ],
    4: [
      [-4.4, 0.8],
      [-1.6, 2.4],
      [1.2, 0.8],
      [4, 2.4],
    ],
  };
  const six: [number, number][] = [
    [-4.4, 0.6],
    [-1.6, 2.6],
    [1.2, 0.6],
    [4, 2.6],
    [-3, 3.6],
    [2.6, 3.6],
  ];
  return (layouts[count] ?? six)[index] ?? six[index % six.length] ?? [0, 0];
}
