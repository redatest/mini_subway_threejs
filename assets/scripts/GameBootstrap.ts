import {
    _decorator,
    Camera,
    Color,
    Component,
    DirectionalLight,
    EventKeyboard,
    EventTouch,
    Input,
    input,
    KeyCode,
    Material,
    MeshRenderer,
    Node,
    Primitive,
    PrimitiveType,
    Vec3,
    tween,
    Tween,
} from 'cc';

const { ccclass } = _decorator;

type WorldObject = {
    node: Node;
    lane: number;
    kind: 'crate' | 'beam' | 'train' | 'coin';
    checked: boolean;
};

@ccclass('GameBootstrap')
export class GameBootstrap extends Component {
    private readonly laneX = [-2.35, 0, 2.35];
    private readonly playerZ = 2.5;

    private player!: Node;
    private body!: Node;
    private camera!: Camera;
    private materials = new Map<string, Material>();
    private primitiveMeshes = new Map<PrimitiveType, Primitive>();
    private trackSegments: Node[] = [];
    private objects: WorldObject[] = [];

    private lane = 1;
    private targetX = 0;
    private speed = 15;
    private elapsed = 0;
    private spawnClock = 0;
    private distance = 0;
    private coins = 0;
    private jumpVelocity = 0;
    private jumpHeight = 0;
    private slideTime = 0;
    private gameOver = false;
    private touchStart = new Vec3();

    onLoad(): void {
        this.createWorld();
        this.createPlayer();
        this.bindInput();
        this.spawnClock = 0.8;
    }

    onDestroy(): void {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    }

    update(dt: number): void {
        if (this.gameOver) return;

        const delta = Math.min(dt, 0.05);
        this.elapsed += delta;
        this.distance += this.speed * delta;
        this.speed = Math.min(27, 15 + this.distance * 0.0018);

        this.updatePlayer(delta);
        this.updateTrack(delta);
        this.updateObjects(delta);
        this.spawnClock -= delta;

        if (this.spawnClock <= 0) {
            this.spawnPattern();
            this.spawnClock = Math.max(0.72, 1.42 - this.elapsed * 0.006);
        }
    }

    private createWorld(): void {
        const cameraNode = new Node('Main Camera');
        cameraNode.parent = this.node;
        cameraNode.setPosition(0, 8.5, 13.5);
        cameraNode.lookAt(new Vec3(0, 1.2, -12), Vec3.UP);
        this.camera = cameraNode.addComponent(Camera);
        this.camera.fov = 48;
        this.camera.near = 0.1;
        this.camera.far = 180;
        this.camera.clearColor = new Color(116, 181, 218, 255);

        const lightNode = new Node('Key Light');
        lightNode.parent = this.node;
        lightNode.setRotationFromEuler(-38, -28, 0);
        const light = lightNode.addComponent(DirectionalLight);
        light.color = new Color(255, 238, 215, 255);
        light.illuminance = 85000;

        this.makeBox('Station Floor', new Vec3(0, -0.35, -38), new Vec3(15, 0.6, 110), 'floor');
        this.makeBox('Platform Left', new Vec3(-6.2, 0.05, -38), new Vec3(2.2, 0.8, 110), 'platform');
        this.makeBox('Platform Right', new Vec3(6.2, 0.05, -38), new Vec3(2.2, 0.8, 110), 'platform');

        for (let lane = 0; lane < 3; lane++) {
            const x = this.laneX[lane];
            this.makeBox(`Rail bed ${lane}`, new Vec3(x, 0.02, -38), new Vec3(1.7, 0.18, 110), 'railbed');
            this.makeBox(`Rail L ${lane}`, new Vec3(x - 0.57, 0.18, -38), new Vec3(0.12, 0.22, 110), 'rail');
            this.makeBox(`Rail R ${lane}`, new Vec3(x + 0.57, 0.18, -38), new Vec3(0.12, 0.22, 110), 'rail');
            for (let z = -88; z < 8; z += 3.2) {
                this.makeBox(`Sleeper ${lane} ${z}`, new Vec3(x, 0.12, z), new Vec3(1.5, 0.12, 0.34), 'sleeper');
            }
        }

        for (let z = -85; z < 8; z += 15) {
            this.makeBox('Station column L', new Vec3(-7.1, 3.1, z), new Vec3(0.7, 6.2, 0.7), 'column');
            this.makeBox('Station column R', new Vec3(7.1, 3.1, z), new Vec3(0.7, 6.2, 0.7), 'column');
            this.makeBox('Station beam', new Vec3(0, 6.25, z), new Vec3(14.2, 0.45, 0.7), 'beam');
        }
    }

    private createPlayer(): void {
        this.player = new Node('Runner');
        this.player.parent = this.node;
        this.player.setPosition(0, 0, this.playerZ);

        this.body = this.makePrimitiveChild(this.player, 'Body', PrimitiveType.CAPSULE, 'runner', new Vec3(0, 1.05, 0), new Vec3(0.68, 1.05, 0.55));
        this.makePrimitiveChild(this.player, 'Head', PrimitiveType.SPHERE, 'skin', new Vec3(0, 2.0, 0.02), new Vec3(0.48, 0.48, 0.48));
        this.makeBoxChild(this.player, 'Backpack', new Vec3(0, 1.05, -0.38), new Vec3(0.62, 0.7, 0.28), 'backpack');
        this.makePrimitiveChild(this.player, 'Left Shoe', PrimitiveType.BOX, 'shoe', new Vec3(-0.25, 0.18, 0.08), new Vec3(0.32, 0.22, 0.58));
        this.makePrimitiveChild(this.player, 'Right Shoe', PrimitiveType.BOX, 'shoe', new Vec3(0.25, 0.18, 0.08), new Vec3(0.32, 0.22, 0.58));
    }

    private updatePlayer(dt: number): void {
        const current = this.player.position;
        const x = current.x + (this.targetX - current.x) * Math.min(1, dt * 13);
        if (this.jumpHeight > 0 || this.jumpVelocity > 0) {
            this.jumpVelocity -= 22 * dt;
            this.jumpHeight = Math.max(0, this.jumpHeight + this.jumpVelocity * dt);
            if (this.jumpHeight === 0) this.jumpVelocity = 0;
        }
        this.slideTime = Math.max(0, this.slideTime - dt);
        this.player.setPosition(x, this.jumpHeight, this.playerZ);

        const sliding = this.slideTime > 0;
        this.body.setScale(0.68, sliding ? 0.48 : 1.05, 0.55);
        this.body.setPosition(0, sliding ? 0.62 : 1.05, 0);
        this.player.setRotationFromEuler(0, 0, sliding ? -8 : 0);
    }

    private updateTrack(dt: number): void {
        // Les traverses défilent pour donner l'impression de progression.
        for (const child of this.node.children) {
            if (!child.name.startsWith('Sleeper ')) continue;
            const p = child.position;
            const z = p.z + this.speed * dt;
            child.setPosition(p.x, p.y, z > 7 ? -91 : z);
        }
    }

    private updateObjects(dt: number): void {
        for (let i = this.objects.length - 1; i >= 0; i--) {
            const item = this.objects[i];
            const p = item.node.position;
            item.node.setPosition(p.x, p.y, p.z + this.speed * dt);

            if (Math.abs(item.node.position.z - this.playerZ) < 1.25 && !item.checked) {
                item.checked = true;
                if (item.kind === 'coin') {
                    if (item.lane === this.lane) {
                        this.coins++;
                        item.node.destroy();
                    }
                } else if (item.lane === this.lane) {
                    const safeJump = item.kind === 'crate' && this.jumpHeight > 1.15;
                    const safeSlide = item.kind === 'beam' && this.slideTime > 0.15;
                    if (!safeJump && !safeSlide) this.endRun();
                }
            }

            if (item.node.position.z > 12 || !item.node.isValid) {
                if (item.node.isValid) item.node.destroy();
                this.objects.splice(i, 1);
            }
        }
    }

    private spawnPattern(): void {
        const lane = Math.floor(Math.random() * 3);
        const roll = Math.random();

        if (roll < 0.34) {
            this.spawnObstacle(lane, 'crate');
        } else if (roll < 0.58) {
            this.spawnObstacle(lane, 'beam');
        } else if (roll < 0.78) {
            this.spawnObstacle(lane, 'train');
        } else {
            for (let i = 0; i < 5; i++) this.spawnCoin(lane, -66 - i * 2.2);
        }

        if (Math.random() > 0.62) {
            const coinLane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
            for (let i = 0; i < 4; i++) this.spawnCoin(coinLane, -65 - i * 2.1);
        }
    }

    private spawnObstacle(lane: number, kind: 'crate' | 'beam' | 'train'): void {
        const x = this.laneX[lane];
        let node: Node;

        if (kind === 'crate') {
            node = this.makeBox('Crate obstacle', new Vec3(x, 0.85, -68), new Vec3(1.35, 1.7, 1.25), 'crate');
        } else if (kind === 'beam') {
            node = this.makeBox('Overhead barrier', new Vec3(x, 1.65, -68), new Vec3(1.8, 0.45, 1.1), 'warning');
            this.makeBoxChild(node, 'Barrier legs', new Vec3(-0.72, -0.7, 0), new Vec3(0.16, 1.4, 0.18), 'warning');
            this.makeBoxChild(node, 'Barrier legs 2', new Vec3(0.72, -0.7, 0), new Vec3(0.16, 1.4, 0.18), 'warning');
        } else {
            node = this.makeBox('Oncoming train', new Vec3(x, 1.8, -72), new Vec3(1.95, 3.6, 10), 'train');
            this.makeBoxChild(node, 'Train windshield', new Vec3(0, 0.55, 5.02), new Vec3(1.45, 1.0, 0.05), 'glass');
        }

        this.objects.push({ node, lane, kind, checked: false });
    }

    private spawnCoin(lane: number, z: number): void {
        const node = this.makePrimitive('Coin', PrimitiveType.CYLINDER, new Vec3(this.laneX[lane], 1.25, z), new Vec3(0.52, 0.13, 0.52), 'coin');
        node.setRotationFromEuler(90, 0, 0);
        this.objects.push({ node, lane, kind: 'coin', checked: false });
    }

    private makeBox(name: string, position: Vec3, scale: Vec3, material: string): Node {
        return this.makePrimitive(name, PrimitiveType.BOX, position, scale, material);
    }

    private makePrimitive(name: string, type: PrimitiveType, position: Vec3, scale: Vec3, material: string): Node {
        const node = new Node(name);
        node.parent = this.node;
        node.setPosition(position);
        node.setScale(scale);
        const renderer = node.addComponent(MeshRenderer);
        let mesh = this.primitiveMeshes.get(type);
        if (!mesh) {
            mesh = new Primitive(type);
            mesh.onLoaded();
            this.primitiveMeshes.set(type, mesh);
        }
        renderer.mesh = mesh;
        renderer.setMaterial(this.getMaterial(material), 0);
        return node;
    }

    private makePrimitiveChild(parent: Node, name: string, type: PrimitiveType, material: string, position: Vec3, scale: Vec3): Node {
        const node = new Node(name);
        node.parent = parent;
        node.setPosition(position);
        node.setScale(scale);
        const renderer = node.addComponent(MeshRenderer);
        let mesh = this.primitiveMeshes.get(type);
        if (!mesh) {
            mesh = new Primitive(type);
            mesh.onLoaded();
            this.primitiveMeshes.set(type, mesh);
        }
        renderer.mesh = mesh;
        renderer.setMaterial(this.getMaterial(material), 0);
        return node;
    }

    private makeBoxChild(parent: Node, name: string, position: Vec3, scale: Vec3, material: string): Node {
        return this.makePrimitiveChild(parent, name, PrimitiveType.BOX, material, position, scale);
    }

    private getMaterial(key: string): Material {
        const existing = this.materials.get(key);
        if (existing) return existing;

        const palette: Record<string, Color> = {
            floor: new Color(47, 57, 68, 255),
            platform: new Color(91, 105, 116, 255),
            railbed: new Color(63, 70, 78, 255),
            rail: new Color(190, 203, 211, 255),
            sleeper: new Color(111, 78, 57, 255),
            column: new Color(226, 225, 211, 255),
            beam: new Color(248, 178, 51, 255),
            runner: new Color(242, 104, 42, 255),
            skin: new Color(245, 190, 145, 255),
            backpack: new Color(30, 126, 180, 255),
            shoe: new Color(38, 44, 53, 255),
            crate: new Color(201, 112, 48, 255),
            warning: new Color(247, 190, 45, 255),
            train: new Color(39, 132, 183, 255),
            glass: new Color(138, 207, 224, 255),
            coin: new Color(255, 207, 52, 255),
        };

        const material = new Material();
        material.initialize({ effectName: 'builtin-standard' });
        material.setProperty('mainColor', palette[key] ?? Color.WHITE);
        this.materials.set(key, material);
        return material;
    }

    private bindInput(): void {
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    }

    private onKeyDown(event: EventKeyboard): void {
        if (this.gameOver) {
            if (event.keyCode === KeyCode.KEY_R || event.keyCode === KeyCode.ENTER) this.restart();
            return;
        }

        switch (event.keyCode) {
            case KeyCode.ARROW_LEFT:
            case KeyCode.KEY_A: this.changeLane(-1); break;
            case KeyCode.ARROW_RIGHT:
            case KeyCode.KEY_D: this.changeLane(1); break;
            case KeyCode.ARROW_UP:
            case KeyCode.KEY_W:
            case KeyCode.SPACE: this.jump(); break;
            case KeyCode.ARROW_DOWN:
            case KeyCode.KEY_S: this.slide(); break;
        }
    }

    private onTouchStart(event: EventTouch): void {
        const p = event.getLocation();
        this.touchStart.set(p.x, p.y, 0);
    }

    private onTouchEnd(event: EventTouch): void {
        const p = event.getLocation();
        const dx = p.x - this.touchStart.x;
        const dy = p.y - this.touchStart.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 35) return;

        if (Math.abs(dx) > Math.abs(dy)) this.changeLane(dx > 0 ? 1 : -1);
        else if (dy > 0) this.jump();
        else this.slide();
    }

    private changeLane(direction: number): void {
        this.lane = Math.max(0, Math.min(2, this.lane + direction));
        this.targetX = this.laneX[this.lane];
    }

    private jump(): void {
        if (this.jumpHeight > 0.05 || this.slideTime > 0) return;
        this.jumpVelocity = 9.2;
    }

    private slide(): void {
        if (this.jumpHeight > 0.1) return;
        this.slideTime = 0.85;
    }

    private endRun(): void {
        this.gameOver = true;
        console.info(`Mini Subway — run ended | distance: ${Math.floor(this.distance)} | coins: ${this.coins}. Press R to restart.`);
    }

    private restart(): void {
        for (const item of this.objects) if (item.node.isValid) item.node.destroy();
        this.objects = [];
        this.distance = 0;
        this.coins = 0;
        this.speed = 15;
        this.elapsed = 0;
        this.lane = 1;
        this.targetX = 0;
        this.jumpHeight = 0;
        this.jumpVelocity = 0;
        this.slideTime = 0;
        this.player.setPosition(0, 0, this.playerZ);
        this.gameOver = false;
        this.spawnClock = 0.6;
    }
}
