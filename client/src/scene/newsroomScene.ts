/**
 * The 3D newsroom (T-015; NFR 5): a top-down, flat-shaded placeholder room
 * built from primitives, with one figure per NPC, a records desk, and a
 * corkboard. Clicking a figure (or its label) opens that NPC's interview;
 * clicking the desk opens the records desk, and the corkboard the Fact-Check
 * Board (T-038). Three.js lives only in client/; the engine never sees it.
 *
 * The room is static, so it renders on demand (resize, hover) rather than
 * every frame, which keeps low-end PCs cool. `?fps` in the URL renders every
 * frame and shows the frame rate, for measuring lab PCs.
 */
import { layoutLabels } from './labelLayout';
import {
  AmbientLight,
  CapsuleGeometry,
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
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Reliability } from '@viral/engine';
import type { GraphicsQuality } from '../ui/graphics';
import { reliabilityWords, renderStars } from '../ui/stars';
import { appearanceFor, type Appearance } from '../art/cast';
import { ACCENT, PALETTE, hex } from './palette';

/** The room's light, and the warm late light it turns to near the deadline (T-029). */
const LIGHT = {
  ambient: 0xffffff,
  sun: 0xfff1dc,
  lateAmbient: 0xffc489,
  lateSun: 0xff9a4d,
} as const;

export interface RoomNpc {
  readonly id: string;
  readonly name: string;
  /** Short status under the name, e.g. "2 more questions". */
  readonly detail: string;
  /** Shown as stars beside the status (T-037), and said in the label's name. */
  readonly reliability: Reliability;
}

export interface NewsroomSceneOptions {
  readonly quality: GraphicsQuality;
  readonly npcs: readonly RoomNpc[];
  readonly onNpc: (npcId: string) => void;
  readonly onDesk: () => void;
  /** The corkboard on the wall (T-038). */
  readonly onBoard: () => void;
  /** Render every frame and show the frame rate (for measuring lab PCs). */
  readonly measureFps?: boolean;
}

/** Room size in world units (x across, z toward the camera). */
const ROOM = { width: 14, depth: 9 };
/** World units visible vertically; the camera widens with the viewport. */
const VIEW_HEIGHT = 9.4;
const DESK_ID = '__desk__';
const BOARD_ID = '__board__';

interface Target {
  readonly id: string;
  readonly group: Group;
  readonly ring: Mesh<RingGeometry, MeshLambertMaterial>;
  /** Where the label sits, in world space. */
  readonly anchor: Vector3;
  readonly label: HTMLButtonElement;
}

export class NewsroomScene {
  /** Each label's size when not pointed at (placeLabels). */
  private readonly restSizes = new WeakMap<HTMLElement, { width: number; height: number }>();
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
  private ambient: AmbientLight | undefined;
  private sun: DirectionalLight | undefined;
  private warmth = 0;

  constructor(private readonly options: NewsroomSceneOptions) {
    this.quality = options.quality;
    const standard = options.quality === 'standard';

    this.element = document.createElement('div');
    this.element.className = 'room';
    this.element.setAttribute('role', 'group');
    this.element.setAttribute('aria-label', 'Newsroom floor');

    // Throws if WebGL cannot start; the caller falls back to the list view.
    // Transparent: the room stands on the desk page, not in a box of its own.
    this.renderer = new WebGLRenderer({
      alpha: true,
      antialias: standard,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(standard ? Math.min(window.devicePixelRatio, 2) : 0.75);
    this.renderer.shadowMap.enabled = standard;
    this.renderer.setClearColor(PALETTE.cream, 0);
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
      target?.label.setAttribute('aria-label', spokenLabel(npc.name, npc.detail, npc.reliability));
    }
  }

  /**
   * Deadline pressure (T-029): 0 is the normal room; towards 1 the light turns
   * to late-afternoon orange and dims a little. Re-renders only on a change.
   */
  setWarmth(level: number): void {
    const warmth = Math.round(Math.min(1, Math.max(0, level)) * 20) / 20;
    if (warmth === this.warmth || !this.ambient || !this.sun) return;
    this.warmth = warmth;
    this.ambient.color.set(LIGHT.ambient).lerp(new Color(LIGHT.lateAmbient), warmth);
    this.sun.color.set(LIGHT.sun).lerp(new Color(LIGHT.lateSun), warmth);
    this.ambient.intensity = 1.7 - 0.25 * warmth;
    this.render();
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
    const place = (mesh: Mesh, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z);
      return add(mesh);
    };

    this.ambient = new AmbientLight(LIGHT.ambient, 1.7);
    this.scene.add(this.ambient);
    const sun = new DirectionalLight(LIGHT.sun, 1.7);
    this.sun = sun;
    sun.position.set(-4, 12, 6);
    sun.castShadow = shadows;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7 });
    this.scene.add(sun);

    // Floor: warm boards with a rug in the middle.
    const floor = box(ROOM.width, 0.1, ROOM.depth, PALETTE.cream);
    floor.castShadow = false;
    place(floor, 0, -0.05, 0);
    for (let i = 1; i < 9; i += 1) {
      const seam = box(ROOM.width, 0.005, 0.03, PALETTE.wood);
      seam.castShadow = false;
      place(seam, 0, 0.003, -ROOM.depth / 2 + i * 1);
    }
    const rug = box(7, 0.02, 3.6, PALETTE.teal);
    rug.castShadow = false;
    place(rug, 0, 0.012, 1.7);
    const rugBorder = box(7.4, 0.015, 4, PALETTE.brick);
    rugBorder.castShadow = false;
    place(rugBorder, 0, 0.008, 1.7);

    // Brick back wall with windows to a teal sky; a plain side wall.
    place(box(ROOM.width, 2.4, 0.3, PALETTE.brick), 0, 1.2, -ROOM.depth / 2);
    for (let row = 0; row < 6; row += 1) {
      const mortar = box(ROOM.width, 0.025, 0.02, PALETTE.cream);
      place(mortar, 0, 0.3 + row * 0.38, -ROOM.depth / 2 + 0.16);
    }
    for (const x of [-2.4, 0.8, 3.6]) {
      place(box(1.5, 1.2, 0.06, PALETTE.paper), x, 1.45, -ROOM.depth / 2 + 0.17);
      place(box(1.3, 1, 0.07, PALETTE.teal), x, 1.45, -ROOM.depth / 2 + 0.18);
      place(box(0.06, 1, 0.08, PALETTE.paper), x, 1.45, -ROOM.depth / 2 + 0.19);
    }
    place(box(0.3, 2.4, ROOM.depth, PALETTE.cream), -ROOM.width / 2, 1.2, 0);

    // Set dressing (not interactive): the editor's table, the press, a plant.
    place(box(3.2, 0.75, 1.6, PALETTE.wood), -1.2, 0.375, -2.6);
    for (const [x, z, w] of [
      [-2.2, -2.7, 0.7],
      [-1, -2.4, 0.6],
      [0, -2.8, 0.8],
    ] as const) {
      place(box(w, 0.04, 0.5, PALETTE.paper), x, 0.77, z);
    }
    // The corkboard on the back wall (T-038): the Fact-Check Board. The group
    // stands a metre out from the wall, so its ring on the floor shows whole.
    const board = new Group();
    const boardZ = -0.8;
    const frame = box(2.2, 1.1, 0.08, PALETTE.wood);
    frame.position.set(0, 1.4, boardZ);
    board.add(frame);
    for (const [x, y, color] of [
      [-0.6, 1.55, PALETTE.paper],
      [0.1, 1.25, PALETTE.cream],
      [0.7, 1.55, PALETTE.paper],
    ] as const) {
      const note = box(0.5, 0.38, 0.02, color);
      note.position.set(x, y, boardZ + 0.05);
      board.add(note);
    }
    const pin = box(0.2, 0.2, 0.02, PALETTE.brick);
    pin.position.set(0.1, 1.62, boardZ + 0.06);
    board.add(pin);
    board.position.set(-5.2, 0, -ROOM.depth / 2 + 1);
    add(board);
    this.addTarget(
      BOARD_ID,
      board,
      0.95,
      // Under the board, over its ring, so the label never hides the board.
      new Vector3(-5.2, 0, -ROOM.depth / 2 + 1.55),
      'Fact-check board',
      'Cross-reference',
      'Fact-check board',
    );
    place(box(1.6, 1.1, 1.2, PALETTE.navy), -5.6, 0.55, 3.2);
    place(box(1.7, 0.12, 0.5, PALETTE.paper), -5.6, 1.16, 3.2);
    place(new Mesh(new CylinderGeometry(0.3, 0.24, 0.5, 8), flat(PALETTE.brick)), 6.2, 0.25, 3.4);
    place(new Mesh(new IcosahedronGeometry(0.55, 0), flat(PALETTE.teal)), 6.2, 0.95, 3.4);

    // Records desk: a desk, a filing cabinet, and stacks of paper.
    const desk = new Group();
    const top = box(2.6, 0.8, 1.2, PALETTE.wood);
    top.position.y = 0.4;
    const cabinet = box(0.9, 1.3, 0.9, PALETTE.navy);
    cabinet.position.set(1.8, 0.65, -0.1);
    desk.add(top, cabinet);
    for (const y of [0.35, 0.8]) {
      const drawer = box(0.7, 0.04, 0.02, PALETTE.cream);
      drawer.position.set(1.8, y, 0.36);
      desk.add(drawer);
    }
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

    // One person per NPC, spread across the floor, facing the camera.
    this.options.npcs.forEach((npc, i) => {
      const figure = person(appearanceFor(npc.id));
      const [x, z] = npcSpot(i, this.options.npcs.length);
      figure.position.set(x, 0, z);
      figure.scale.setScalar(1.3);
      figure.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.25;
      add(figure);
      this.addTarget(
        npc.id,
        figure,
        0.85,
        new Vector3(x, 2.65, z),
        shortName(npc.name),
        npc.detail,
        npc.name,
        0,
        npc.reliability,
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
    /** A source's reliability, shown as stars (T-037); the records desk has none. */
    reliability?: Reliability,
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
    ring.position.set(group.position.x + ringOffsetX, 0.04, group.position.z);
    this.scene.add(ring);

    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'room-label';
    label.setAttribute('aria-label', spokenLabel(fullName, detail, reliability));
    const title = document.createElement('span');
    title.className = 'room-label-name';
    title.textContent = name;
    const sub = document.createElement('span');
    sub.className = 'room-label-detail';
    sub.textContent = detail;
    if (reliability) {
      const line = document.createElement('span');
      line.className = 'room-label-line';
      line.append(renderStars(reliability), sub);
      label.append(title, line);
    } else {
      label.append(title, sub);
    }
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
    else if (target.id === BOARD_ID) this.options.onBoard();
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

  /**
   * Keeps each HTML label over its object, inside the room's frame, and clear
   * of the others (labelLayout.ts): a card that would cover another moves
   * sideways or up, its pin stretched to still point at its person.
   */
  private placeLabels(): void {
    const room = { width: this.element.clientWidth, height: this.element.clientHeight };
    const projected = new Vector3();
    const requests = this.targets.map((target) => {
      projected.copy(target.anchor).project(this.camera);
      // The size at rest: a card pointed at grows, and must not push the others around.
      const { label } = target;
      if (!label.matches('.hover, :focus-visible') || !this.restSizes.has(label)) {
        this.restSizes.set(label, { width: label.offsetWidth, height: label.offsetHeight });
      }
      const size = this.restSizes.get(label) ?? { width: 0, height: 0 };
      return {
        x: ((projected.x + 1) / 2) * room.width,
        y: ((1 - projected.y) / 2) * room.height,
        ...size,
      };
    });
    layoutLabels(requests, room).forEach((place, i) => {
      const target = this.targets[i];
      const request = requests[i];
      if (!target || !request) return;
      const { style } = target.label;
      style.left = `${place.centre}px`;
      // At the anchor: the transform lifts the card, and its pin spans the lift.
      style.top = `${request.y}px`;
      style.setProperty('--lift', `${place.lift}px`);
      style.setProperty('--pin-offset', `${place.pinOffset}px`);
    });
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

/** A low-poly person in the character's colours (head, hair, eyes, arms, legs, headwear). */
function person(look: Appearance): Group {
  const group = new Group();
  const skin = hex(look.skin);
  const hair = hex(look.hair);
  const clothes = hex(look.clothes);
  const part = (mesh: Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // Legs and shoes.
  for (const side of [-1, 1]) {
    part(
      new Mesh(new CylinderGeometry(0.1, 0.09, 0.62, 6), flat(PALETTE.ink)),
      side * 0.13,
      0.31,
      0,
    );
    part(box(0.16, 0.08, 0.26, PALETTE.ink), side * 0.13, 0.04, 0.05);
  }
  // Torso (and an apron or a jacket front).
  part(new Mesh(new CylinderGeometry(0.27, 0.32, 0.66, 8), flat(clothes)), 0, 0.95, 0);
  if (look.outfit === 'apron') part(box(0.4, 0.5, 0.04, PALETTE.cream), 0, 0.9, 0.3);
  if (look.outfit === 'blazer') part(box(0.12, 0.5, 0.04, PALETTE.paper), 0, 1.02, 0.29);
  // Arms with hands.
  for (const side of [-1, 1]) {
    const arm = part(
      new Mesh(new CapsuleGeometry(0.075, 0.46, 3, 6), flat(clothes)),
      side * 0.36,
      0.96,
      0,
    );
    arm.rotation.z = side * 0.12;
    part(new Mesh(new IcosahedronGeometry(0.075, 0), flat(skin)), side * 0.4, 0.66, 0);
  }
  // Neck, head, eyes.
  part(new Mesh(new CylinderGeometry(0.08, 0.09, 0.12, 6), flat(skin)), 0, 1.33, 0);
  part(new Mesh(new IcosahedronGeometry(0.25, 1), flat(skin)), 0, 1.6, 0);
  for (const side of [-1, 1]) {
    part(new Mesh(new IcosahedronGeometry(0.035, 0), flat(PALETTE.ink)), side * 0.09, 1.63, 0.22);
  }
  if (look.glasses) part(box(0.3, 0.03, 0.02, PALETTE.ink), 0, 1.64, 0.25);
  if (look.facialHair !== 'none') {
    part(
      box(
        look.facialHair === 'beard' ? 0.28 : 0.16,
        look.facialHair === 'beard' ? 0.14 : 0.04,
        0.06,
        hair,
      ),
      0,
      look.facialHair === 'beard' ? 1.46 : 1.52,
      0.2,
    );
  }
  // Hair.
  if (look.hairStyle !== 'bald') {
    const cap = part(
      new Mesh(new SphereGeometry(0.27, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.1), flat(hair)),
      0,
      1.62,
      -0.02,
    );
    cap.rotation.x = -0.25;
  }
  if (look.hairStyle === 'long') part(box(0.44, 0.42, 0.14, hair), 0, 1.45, -0.16);
  if (look.hairStyle === 'bun')
    part(new Mesh(new IcosahedronGeometry(0.12, 0), flat(hair)), 0, 1.86, -0.12);
  // Headwear.
  if (look.headwear !== 'none') {
    const color = hex(look.headwearColor);
    const crown = part(
      new Mesh(new SphereGeometry(0.27, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.6), flat(color)),
      0,
      1.67,
      -0.02,
    );
    crown.scale.y = look.headwear === 'helmet' ? 1.1 : 0.9;
    const brim =
      look.headwear === 'helmet'
        ? new CylinderGeometry(0.38, 0.38, 0.04, 10)
        : new BoxGeometry(0.32, 0.03, 0.22);
    part(new Mesh(brim, flat(color)), 0, 1.76, look.headwear === 'helmet' ? 0 : 0.22);
  }
  return group;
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
    5: [
      [-4.6, 0.6],
      [-2.2, 2.6],
      [0.2, 0.6],
      [2.6, 2.6],
      [4.9, 0.6],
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

/** A room label's spoken name: the full name, the reliability in words, the status. */
function spokenLabel(name: string, detail: string, reliability?: Reliability): string {
  return reliability
    ? `${name}, ${reliabilityWords(reliability)}, ${detail}`
    : `${name}, ${detail}`;
}
