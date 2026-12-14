import {
    _decorator, Component, Node, Vec3, Color, Material, Mesh, MeshRenderer,
    Camera, DirectionalLight, primitives, utils,
    Input, input, EventKeyboard, EventTouch, KeyCode,
    Canvas, UITransform, Label, HorizontalTextAlignment, VerticalTextAlignment, Layers,
    sys,
} from 'cc';

const { ccclass, property } = _decorator;

type ObstacleKind = 'barrier' | 'low' | 'train' | 'coin';
interface SpawnedObject {
    node: Node;
    lane: number;
    kind: ObstacleKind;
    resolved: boolean;
}

@ccclass('GameBootstrap')
export class GameBootstrap extends Component {
    @property({ tooltip: 'Vitesse initiale du parcours' })
    initialSpeed = 17;

    private readonly laneX = [-2.25, 0, 2.25];
    private readonly playerZ = 4;
    private mats = new Map<string, Material>();
    private meshes = new Map<string, Mesh>();
    private player!: Node;
    private playerTorso!: Node;
    private leftLegPivot!: Node;
    private rightLegPivot!: Node;
    private leftArmPivot!: Node;
    private rightArmPivot!: Node;
    private hud!: Label;
    private overlay!: Label;
    private objects: SpawnedObject[] = [];
    private sleepers: Node[] = [];
    private lane = 1;
    private targetX = 0;
    private speed = 17;
    private distance = 0;
    private coins = 0;
    private spawnTimer = 1;
    private jumpY = 0;
    private jumpV = 0;
    private slideTimer = 0;
    private paused = false;
    private started = false;
    private ended = false;
    private touchStart = new Vec3();
    private best = 0;

    onLoad(): void {
        this.speed = this.initialSpeed;
        this.best = Number(this.readBest());
        this.createMaterials();
        this.createWorld();
        this.createRunner();
        this.createHud();
        this.bindControls();
        this.overlay.string = 'MINI SUBWAY\nSwipe or press a key to start';
        this.refreshHud();
    }

    onDestroy(): void {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    }

    update(dt: number): void {
        if (!this.started || this.paused || this.ended) return;
        const delta = Math.min(dt, 0.05);
        this.distance += this.speed * delta;
        this.speed = Math.min(31, this.initialSpeed + this.distance * 0.0015);
        this.updateRunner(delta);
        this.updateWorld(delta);
        this.updateObjects(delta);
        this.spawnTimer -= delta;
        if (this.spawnTimer <= 0) {
            this.spawnPattern();
            this.spawnTimer = Math.max(0.72, 1.32 - this.distance * 0.000025);
        }
        this.refreshHud();
    }

    private createMaterials(): void {
        const colors: Record<string, Color> = {
            asphalt: new Color(28, 37, 50), platform: new Color(72, 88, 101),
            rail: new Color(174, 190, 202), sleeper: new Color(83, 59, 48),
            concrete: new Color(166, 181, 190), orange: new Color(245, 116, 48),
            skin: new Color(246, 194, 151), blue: new Color(24, 83, 119),
            dark: new Color(33, 43, 55), yellow: new Color(255, 203, 45),
            red: new Color(220, 67, 57), train: new Color(22, 91, 132),
            glass: new Color(77, 171, 195), green: new Color(60, 167, 112),
            white: new Color(245, 245, 235), neon: new Color(255, 178, 67),
        };
        for (const [key, color] of Object.entries(colors)) {
            const material = new Material();
            material.initialize({ effectName: 'builtin-unlit', defines: { USE_COLOR: true } });
            material.setProperty('mainColor', color);
            this.mats.set(key, material);
        }
    }

    private mesh(kind: 'box' | 'sphere' | 'cylinder' | 'capsule'): Mesh {
        const cached = this.meshes.get(kind);
        if (cached) return cached;
        let geometry;
        switch (kind) {
            case 'sphere':
                geometry = primitives.sphere(0.5, { segments: 18 });
                break;
            case 'cylinder':
                geometry = primitives.cylinder(0.5, 0.5, 1, { radialSegments: 24 });
                break;
            case 'capsule':
                geometry = primitives.capsule(0.35, 0.35, 1.3, { sides: 18, heightSegments: 10 });
                break;
            default:
                geometry = primitives.box({ width: 1, height: 1, length: 1 });
                break;
        }
        const mesh = utils.createMesh(geometry);
        this.meshes.set(kind, mesh);
        return mesh;
    }

    private addShape(parent: Node, name: string, kind: 'box' | 'sphere' | 'cylinder' | 'capsule',
        position: Vec3, scale: Vec3, material: string): Node {
        const node = new Node(name);
        node.parent = parent;
        node.setPosition(position);
        node.setScale(scale);
        const renderer = node.addComponent(MeshRenderer);
        renderer.mesh = this.mesh(kind);
        renderer.setMaterial(this.mats.get(material)!, 0);
        return node;
    }

    private createWorld(): void {
        const cameraNode = new Node('Main Camera');
        cameraNode.parent = this.node;
        cameraNode.setPosition(0, 8.2, 15.8);
        cameraNode.lookAt(new Vec3(0, 1.4, -14));
        const camera = cameraNode.addComponent(Camera);
        camera.fov = 48;
        camera.near = 0.1;
        camera.far = 180;
        camera.visibility = Layers.Enum.DEFAULT;
        camera.clearColor = new Color(48, 75, 101, 255);

        const sunNode = new Node('Sun');
        sunNode.parent = this.node;
        sunNode.setRotationFromEuler(-42, -28, 0);
        const sun = sunNode.addComponent(DirectionalLight);
        sun.illuminance = 85000;
        sun.color = new Color(255, 238, 218);

        this.addShape(this.node, 'Track Foundation', 'box', new Vec3(0, -0.42, -42), new Vec3(9.4, 0.6, 110), 'asphalt');
        this.addShape(this.node, 'Left Platform', 'box', new Vec3(-6.1, -0.04, -42), new Vec3(2.7, 0.9, 110), 'platform');
        this.addShape(this.node, 'Right Platform', 'box', new Vec3(6.1, -0.04, -42), new Vec3(2.7, 0.9, 110), 'platform');
        this.addShape(this.node, 'Left safety edge', 'box', new Vec3(-4.72, 0.43, -42), new Vec3(0.12, 0.08, 110), 'yellow');
        this.addShape(this.node, 'Right safety edge', 'box', new Vec3(4.72, 0.43, -42), new Vec3(0.12, 0.08, 110), 'yellow');

        for (let lane = 0; lane < 3; lane++) {
            const x = this.laneX[lane];
            this.addShape(this.node, 'Track bed', 'box', new Vec3(x, -0.02, -42), new Vec3(1.85, 0.2, 110), 'dark');
            for (const offset of [-0.62, 0.62]) {
                this.addShape(this.node, 'Steel rail', 'box', new Vec3(x + offset, 0.12, -42), new Vec3(0.13, 0.22, 110), 'rail');
            }
            for (let z = -94; z < 12; z += 2.7) {
                const sleeper = this.addShape(this.node, 'Track sleeper', 'box', new Vec3(x, 0.04, z), new Vec3(1.55, 0.12, 0.34), 'sleeper');
                this.sleepers.push(sleeper);
            }
        }

        for (let z = -92; z < 15; z += 13) {
            this.addShape(this.node, 'Station pillar L', 'box', new Vec3(-7.55, 3.1, z), new Vec3(0.62, 6.2, 0.62), 'concrete');
            this.addShape(this.node, 'Station pillar R', 'box', new Vec3(7.55, 3.1, z), new Vec3(0.62, 6.2, 0.62), 'concrete');
            this.addShape(this.node, 'Roof crossbar', 'box', new Vec3(0, 6.25, z), new Vec3(15.7, 0.24, 0.65), 'concrete');
            this.addShape(this.node, 'Station light', 'box', new Vec3(0, 5.95, z + 1), new Vec3(3.4, 0.08, 0.22), 'white');
            this.addShape(this.node, 'Route display', 'box', new Vec3(-5.9, 3.6, z + 1.5), new Vec3(1.4, 0.8, 0.16), 'blue');
            this.addShape(this.node, 'Bench seat', 'box', new Vec3(5.9, 0.85, z + 3.5), new Vec3(1.5, 0.18, 0.55), 'dark');
            this.addShape(this.node, 'Bench back', 'box', new Vec3(5.9, 1.35, z + 3.75), new Vec3(1.5, 0.8, 0.16), 'blue');
        }
        this.addShape(this.node, 'Station sign', 'box', new Vec3(0, 4.65, -12), new Vec3(5.2, 0.95, 0.22), 'blue');
    }

    private createRunner(): void {
        this.player = new Node('Player');
        this.player.parent = this.node;
        this.player.setPosition(0, 0, this.playerZ);
        this.addShape(this.player, 'Torso', 'capsule', new Vec3(0, 1.05, 0), new Vec3(1, 1, 0.8), 'orange');
        this.playerTorso = this.player.children[0];
        this.addShape(this.player, 'Head', 'sphere', new Vec3(0, 1.95, 0.02), new Vec3(0.76, 0.76, 0.76), 'skin');
        this.addShape(this.player, 'Hair', 'sphere', new Vec3(0, 2.22, -0.06), new Vec3(0.78, 0.42, 0.74), 'dark');
        this.addShape(this.player, 'Left eye', 'sphere', new Vec3(-0.16, 2.0, 0.37), new Vec3(0.075, 0.095, 0.045), 'dark');
        this.addShape(this.player, 'Right eye', 'sphere', new Vec3(0.16, 2.0, 0.37), new Vec3(0.075, 0.095, 0.045), 'dark');
        this.addShape(this.player, 'Jacket stripe', 'box', new Vec3(0, 1.12, 0.34), new Vec3(0.12, 0.72, 0.035), 'yellow');
        this.addShape(this.player, 'Backpack', 'box', new Vec3(0, 1.05, -0.48), new Vec3(0.76, 0.85, 0.38), 'blue');
        this.leftLegPivot = new Node('Left leg pivot');
        this.leftLegPivot.parent = this.player;
        this.leftLegPivot.setPosition(-0.22, 0.72, 0);
        this.addShape(this.leftLegPivot, 'Left leg', 'box', new Vec3(0, -0.34, 0), new Vec3(0.24, 0.68, 0.3), 'dark');
        this.addShape(this.leftLegPivot, 'Left shoe', 'box', new Vec3(0, -0.65, 0.15), new Vec3(0.34, 0.2, 0.52), 'white');

        this.rightLegPivot = new Node('Right leg pivot');
        this.rightLegPivot.parent = this.player;
        this.rightLegPivot.setPosition(0.22, 0.72, 0);
        this.addShape(this.rightLegPivot, 'Right leg', 'box', new Vec3(0, -0.34, 0), new Vec3(0.24, 0.68, 0.3), 'dark');
        this.addShape(this.rightLegPivot, 'Right shoe', 'box', new Vec3(0, -0.65, 0.15), new Vec3(0.34, 0.2, 0.52), 'white');

        this.leftArmPivot = new Node('Left arm pivot');
        this.leftArmPivot.parent = this.player;
        this.leftArmPivot.setPosition(-0.43, 1.48, 0);
        this.addShape(this.leftArmPivot, 'Left arm', 'capsule', new Vec3(0, -0.38, 0), new Vec3(0.34, 0.72, 0.34), 'orange');
        this.addShape(this.leftArmPivot, 'Left hand', 'sphere', new Vec3(0, -0.77, 0.02), new Vec3(0.28, 0.28, 0.28), 'skin');

        this.rightArmPivot = new Node('Right arm pivot');
        this.rightArmPivot.parent = this.player;
        this.rightArmPivot.setPosition(0.43, 1.48, 0);
        this.addShape(this.rightArmPivot, 'Right arm', 'capsule', new Vec3(0, -0.38, 0), new Vec3(0.34, 0.72, 0.34), 'orange');
        this.addShape(this.rightArmPivot, 'Right hand', 'sphere', new Vec3(0, -0.77, 0.02), new Vec3(0.28, 0.28, 0.28), 'skin');
    }

    private createHud(): void {
        const canvasNode = new Node('Canvas');
        canvasNode.parent = this.node;
        const canvas = canvasNode.addComponent(Canvas);
        const ui = canvasNode.addComponent(UITransform);
        ui.setContentSize(1280, 720);
        canvasNode.layer = Layers.Enum.UI_2D;

        const uiCameraNode = new Node('UI Camera');
        uiCameraNode.parent = canvasNode;
        uiCameraNode.layer = Layers.Enum.UI_2D;
        const uiCamera = uiCameraNode.addComponent(Camera);
        uiCamera.projection = Camera.ProjectionType.ORTHO;
        uiCamera.orthoHeight = 360;
        uiCamera.priority = 10;
        // Ne pas effacer le rendu 3D : la caméra UI ne nettoie que le depth buffer.
        uiCamera.clearFlags = Camera.ClearFlag.DEPTH_ONLY;
        uiCamera.visibility = Layers.Enum.UI_2D;
        canvas.cameraComponent = uiCamera;

        this.hud = this.makeLabel(canvasNode, 'HUD', new Vec3(0, 300, 0), 34, new Color(255, 255, 255));
        this.overlay = this.makeLabel(canvasNode, 'Overlay', new Vec3(0, 10, 0), 44, new Color(255, 238, 190));
        this.overlay.string = ' ';
    }

    private makeLabel(parent: Node, name: string, position: Vec3, size: number, color: Color): Label {
        const node = new Node(name);
        node.parent = parent;
        node.layer = Layers.Enum.UI_2D;
        node.setPosition(position);
        const transform = node.addComponent(UITransform);
        transform.setContentSize(1100, 100);
        const label = node.addComponent(Label);
        label.fontSize = size;
        label.lineHeight = size * 1.25;
        label.color = color;
        label.horizontalAlign = HorizontalTextAlignment.CENTER;
        label.verticalAlign = VerticalTextAlignment.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        return label;
    }

    private refreshHud(): void {
        if (!this.hud) return;
        this.hud.string = `DISTANCE  ${Math.floor(this.distance)} m       COINS  ${this.coins}       BEST  ${this.best}`;
    }

    private updateRunner(dt: number): void {
        const p = this.player.position;
        const x = p.x + (this.targetX - p.x) * Math.min(1, dt * 14);
        if (this.jumpY > 0 || this.jumpV > 0) {
            this.jumpV -= 24 * dt;
            this.jumpY = Math.max(0, this.jumpY + this.jumpV * dt);
            if (this.jumpY === 0) this.jumpV = 0;
        }
        this.slideTimer = Math.max(0, this.slideTimer - dt);
        this.player.setPosition(x, this.jumpY, this.playerZ);
        const sliding = this.slideTimer > 0;
        this.playerTorso.setScale(1, sliding ? 0.48 : 1, 0.8);
        this.playerTorso.setPosition(0, sliding ? 0.62 : 1.05, 0);
        this.player.setRotationFromEuler(0, 0, sliding ? -12 : 0);
        const runCycle = Math.sin(this.distance * 0.72) * (sliding ? 0.12 : 0.62);
        const armCycle = Math.sin(this.distance * 0.72 + Math.PI) * (sliding ? 0.08 : 0.48);
        this.leftLegPivot.setRotationFromEuler(runCycle * 52, 0, 0);
        this.rightLegPivot.setRotationFromEuler(-runCycle * 52, 0, 0);
        this.leftArmPivot.setRotationFromEuler(armCycle * 52, 0, -5);
        this.rightArmPivot.setRotationFromEuler(-armCycle * 52, 0, 5);
    }

    private updateWorld(dt: number): void {
        for (const sleeper of this.sleepers) {
            const p = sleeper.position;
            const z = p.z + this.speed * dt;
            sleeper.setPosition(p.x, p.y, z > 10 ? -96 : z);
        }
    }

    private updateObjects(dt: number): void {
        for (let i = this.objects.length - 1; i >= 0; i--) {
            const item = this.objects[i];
            if (item.kind === 'coin') {
                item.node.setRotationFromEuler(90, this.distance * 115, 0);
            }

            const p = item.node.position;
            item.node.setPosition(p.x, p.y, p.z + this.speed * dt);
            const current = item.node.position;
            const playerX = this.player.position.x;
            const overlapsX = Math.abs(current.x - playerX) < (item.kind === 'coin' ? 1.05 : 1.35);
            const overlapsZ = item.kind === 'train'
                ? current.z + 5.25 >= this.playerZ - 0.7 && current.z - 5.25 <= this.playerZ + 0.7
                : Math.abs(current.z - this.playerZ) < (item.kind === 'coin' ? 1.35 : 1.05);
            const overlapsY = item.kind !== 'coin' || Math.abs(current.y - (this.player.position.y + 1.25)) < 1.35;

            if (!item.resolved && overlapsX && overlapsZ && overlapsY) {
                item.resolved = true;
                if (item.kind === 'coin') {
                    this.coins++;
                    item.node.destroy();
                } else {
                    const jumped = item.kind === 'low' && this.jumpY > 1.1;
                    const slid = item.kind === 'barrier' && this.slideTimer > 0.12;
                    if (!jumped && !slid) this.finishRun();
                }
            }

            if (current.z > 14 || !item.node.isValid) {
                if (item.node.isValid) item.node.destroy();
                this.objects.splice(i, 1);
            }
        }
    }

    private spawnPattern(): void {
        const lane = Math.floor(Math.random() * 3);
        const roll = Math.random();
        // Favoriser les séquences de collecte et espacer les obstacles pour une jouabilité plus lisible.
        if (roll < 0.42) {
            for (let i = 0; i < 7; i++) this.spawnCoin(lane, -68 - i * 2.25);
        } else if (roll < 0.68) this.spawnObstacle(lane, 'low');
        else if (roll < 0.86) this.spawnObstacle(lane, 'barrier');
        else this.spawnObstacle(lane, 'train');

        if (Math.random() > 0.5) {
            const other = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
            for (let i = 0; i < 4; i++) this.spawnCoin(other, -67 - i * 2.2);
        }
    }

    private spawnObstacle(lane: number, kind: 'low' | 'barrier' | 'train'): void {
        const x = this.laneX[lane];
        let node: Node;
        if (kind === 'low') {
            node = this.addShape(this.node, 'Cargo crate', 'box', new Vec3(x, 0.82, -70), new Vec3(1.45, 1.64, 1.3), 'red');
            this.addShape(node, 'Crate marking', 'box', new Vec3(0, 0.05, 0.67), new Vec3(0.9, 0.1, 0.04), 'yellow');
        } else if (kind === 'barrier') {
            node = this.addShape(this.node, 'Low clearance beam', 'box', new Vec3(x, 1.7, -70), new Vec3(1.85, 0.38, 1), 'yellow');
            this.addShape(node, 'Support left', 'box', new Vec3(-0.78, -0.72, 0), new Vec3(0.14, 1.45, 0.14), 'red');
            this.addShape(node, 'Support right', 'box', new Vec3(0.78, -0.72, 0), new Vec3(0.14, 1.45, 0.14), 'red');
        } else {
            node = this.addShape(this.node, 'Metro train', 'box', new Vec3(x, 1.9, -74), new Vec3(2.0, 3.8, 10.5), 'train');
            this.addShape(node, 'Front windshield', 'box', new Vec3(0, 0.55, 5.28), new Vec3(1.5, 0.95, 0.04), 'glass');
            this.addShape(node, 'Front bumper', 'box', new Vec3(0, -1.55, 5.3), new Vec3(1.85, 0.25, 0.1), 'white');
            this.addShape(node, 'Destination panel', 'box', new Vec3(0, 1.25, 5.3), new Vec3(0.85, 0.24, 0.05), 'yellow');
        }
        this.objects.push({ node, lane, kind, resolved: false });
    }

    private spawnCoin(lane: number, z: number): void {
        const coin = this.addShape(this.node, 'Collectible', 'cylinder', new Vec3(this.laneX[lane], 1.35, z), new Vec3(0.62, 0.14, 0.62), 'yellow');
        coin.setRotationFromEuler(90, 0, 0);
        this.objects.push({ node: coin, lane, kind: 'coin', resolved: false });
    }

    private bindControls(): void {
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    }

    private onKeyDown(event: EventKeyboard): void {
        if (!this.started && !this.ended) {
            this.started = true;
            this.overlay.string = ' ';
        }
        if (event.keyCode === KeyCode.KEY_P || event.keyCode === KeyCode.ESCAPE) {
            this.togglePause();
            return;
        }
        if (this.ended) {
            if (event.keyCode === KeyCode.KEY_R || event.keyCode === KeyCode.ENTER) this.restart();
            return;
        }
        if (this.paused) return;
        switch (event.keyCode) {
            case KeyCode.ARROW_LEFT: case KeyCode.KEY_A: this.moveLane(-1); break;
            case KeyCode.ARROW_RIGHT: case KeyCode.KEY_D: this.moveLane(1); break;
            case KeyCode.ARROW_UP: case KeyCode.KEY_W: case KeyCode.SPACE: this.jump(); break;
            case KeyCode.ARROW_DOWN: case KeyCode.KEY_S: this.slide(); break;
        }
    }

    private onTouchStart(event: EventTouch): void {
        const p = event.getLocation();
        this.touchStart.set(p.x, p.y, 0);
    }

    private onTouchEnd(event: EventTouch): void {
        if (!this.started && !this.ended) {
            this.started = true;
            this.overlay.string = ' ';
            return;
        }
        const p = event.getLocation();
        const dx = p.x - this.touchStart.x;
        const dy = p.y - this.touchStart.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 38) return;
        if (this.ended) { this.restart(); return; }
        if (this.paused) return;
        if (Math.abs(dx) > Math.abs(dy)) this.moveLane(dx > 0 ? 1 : -1);
        else if (dy > 0) this.jump();
        else this.slide();
    }

    private moveLane(direction: number): void {
        this.lane = Math.max(0, Math.min(2, this.lane + direction));
        this.targetX = this.laneX[this.lane];
    }

    private jump(): void {
        if (this.jumpY > 0.05 || this.slideTimer > 0) return;
        this.jumpV = 9.8;
    }

    private slide(): void {
        if (this.jumpY > 0.1) return;
        this.slideTimer = 0.9;
    }

    private togglePause(): void {
        if (this.ended) return;
        this.paused = !this.paused;
        this.overlay.string = this.paused ? 'PAUSE\nAppuie sur P pour reprendre' : ' ';
    }

    private finishRun(): void {
        this.ended = true;
        this.best = Math.max(this.best, Math.floor(this.distance));
        this.writeBest(this.best);
        this.overlay.string = `TERMINÉ\n${Math.floor(this.distance)} m  •  ${this.coins} pièces\nAppuie sur R ou touche l'écran pour rejouer`;
    }

    private restart(): void {
        for (const item of this.objects) if (item.node.isValid) item.node.destroy();
        this.objects.length = 0;
        this.distance = 0;
        this.coins = 0;
        this.speed = this.initialSpeed;
        this.spawnTimer = 0.8;
        this.lane = 1;
        this.targetX = 0;
        this.jumpY = 0;
        this.jumpV = 0;
        this.slideTimer = 0;
        this.paused = false;
        this.started = true;
        this.ended = false;
        this.player.setPosition(0, 0, this.playerZ);
        this.overlay.string = ' ';
        this.refreshHud();
    }

    private readBest(): string {
        try { return sys.localStorage.getItem('mini-subway-best') ?? '0'; }
        catch { return '0'; }
    }

    private writeBest(value: number): void {
        try { sys.localStorage.setItem('mini-subway-best', String(value)); }
        catch { /* stockage indisponible : le jeu reste jouable */ }
    }
}
