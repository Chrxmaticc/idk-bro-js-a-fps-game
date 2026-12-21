import * as THREE from 'three';

export const playerState = {
    moveForward: false, moveBackward: false, moveLeft: false, moveRight: false,
    isSprinting: false, isSliding: false, isDiving: false, isJumping: false, lean: 0,
    velocity: new THREE.Vector3(), direction: new THREE.Vector3(),
    slideTimer: 0, diveTimer: 0, baseHeight: 1.6, groundY: 0,
    maxSpeed: 8.0, sprintMultiplier: 1.45, acceleration: 40.0, airControl: 0.35,
    friction: 12.0, gravity: -24.0, jumpVelocity: 9.0, slideBoost: 1.6,
    rotationX: 0, rotationY: 0,
};

let playerGroup, camera, renderer, playerBody;
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
let walkTimer = 0;

function makeMat(color, roughness=0.85, metalness=0, mapType=null) {
    const opts = { color, roughness, metalness };
    if (mapType === 'fabric') {
        const c = document.createElement('canvas'); c.width=128; c.height=128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#'+color.toString(16).padStart(6,'0'); ctx.fillRect(0,0,128,128);
        for (let i=0;i<800;i++){
            ctx.fillStyle = `rgba(0,0,0,${Math.random()*0.25})`;
            ctx.fillRect(Math.random()*128, Math.random()*128, 2, 1);
        }
        opts.map = new THREE.CanvasTexture(c);
    } else if (mapType === 'leather') {
        const c = document.createElement('canvas'); c.width=128; c.height=128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#'+color.toString(16).padStart(6,'0'); ctx.fillRect(0,0,128,128);
        for (let i=0;i<1200;i++){
            ctx.fillStyle = `rgba(0,0,0,${Math.random()*0.3})`;
            ctx.fillRect(Math.random()*128, Math.random()*128, 1.5, 1.5);
        }
        opts.map = new THREE.CanvasTexture(c);
    }
    return new THREE.MeshStandardMaterial(opts);
}

export function setupMovement(pGroup, cam, rend, scene) {
    playerGroup = pGroup; camera = cam; renderer = rend;

    playerBody = new THREE.Group();
    const pantsMat = makeMat(0x2a3b2c, 0.85, 0, 'fabric');
    const bootsMat = makeMat(0x111111, 0.5, 0.15, 'leather');
    const sockMat = makeMat(0x222222, 0.9, 0);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.22), pantsMat);
    leftLeg.position.set(-0.15, -0.42, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.22), pantsMat);
    rightLeg.position.set(0.15, -0.42, 0);

    const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.32), bootsMat);
    leftBoot.position.set(0, -0.93, -0.06);
    leftLeg.add(leftBoot);
    const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.32), bootsMat);
    rightBoot.position.set(0, -0.93, -0.06);
    rightLeg.add(rightBoot);

    // Socks glimpse
    const leftSock = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.1, 0.23), sockMat);
    leftSock.position.set(0, -0.86, 0);
    leftLeg.add(leftSock);
    const rightSock = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.1, 0.23), sockMat);
    rightSock.position.set(0, -0.86, 0);
    rightLeg.add(rightSock);

    playerBody.add(leftLeg, rightLeg);
    camera.add(playerBody);

    // ===== TOUCH JOYSTICK =====
    const zone = document.getElementById('joystick-zone');
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    let joyActive = false, joyStartX = 0, joyStartY = 0, maxDist = 40;

    zone.addEventListener('touchstart', (e) => {
        const touch = e.touches[0];
        joyActive = true;
        joyStartX = touch.clientX; joyStartY = touch.clientY;
        base.style.display = 'block';
        base.style.left = (joyStartX - 60) + 'px';
        base.style.top = (joyStartY - 60) + 'px';
        knob.style.transform = `translate(-50%, -50%)`;
    });

    zone.addEventListener('touchmove', (e) => {
        if (!joyActive) return;
        const touch = e.touches[0];
        let dx = touch.clientX - joyStartX;
        let dy = touch.clientY - joyStartY;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist > maxDist) { dx = (dx / dist) * maxDist; dy = (dy / dist) * maxDist; }
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;

        playerState.moveForward = dy < -15;
        playerState.moveBackward = dy > 15;
        playerState.moveLeft = dx < -15;
        playerState.moveRight = dx > 15;
        playerState.isSprinting = dist > 35;
    });

    zone.addEventListener('touchend', () => {
        joyActive = false; base.style.display = 'none';
        playerState.moveForward = playerState.moveBackward = playerState.moveLeft = playerState.moveRight = playerState.isSprinting = false;
    });

    let touchStartX = 0, touchStartY = 0;
    document.addEventListener('touchstart', (e) => {
        if (e.target.closest('#joystick-zone') || e.target.classList.contains('btn')) return;
        touchStartX = e.touches[0].clientX; touchStartY = e.touches[0].clientY;
    });
    document.addEventListener('touchmove', (e) => {
        if (e.target.closest('#joystick-zone') || e.target.classList.contains('btn') || playerState.isDiving) return;
        const touchX = e.touches[0].clientX, touchY = e.touches[0].clientY;
        const deltaX = touchX - touchStartX, deltaY = touchY - touchStartY;
        euler.y -= deltaX * 0.005; euler.x -= deltaY * 0.005;
        euler.x = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, euler.x));
        camera.quaternion.setFromEuler(euler);
        touchStartX = touchX; touchStartY = touchY;
    });
    document.addEventListener('mousemove', (e) => {
        if (e.buttons !== 1 || playerState.isDiving) return;
        euler.y -= e.movementX * 0.002; euler.x -= e.movementY * 0.002;
        euler.x = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, euler.x));
        camera.quaternion.setFromEuler(euler);
    });

    document.addEventListener('keydown', (e) => {
        if (e.code === 'KeyW') playerState.moveForward = true;
        if (e.code === 'KeyS') playerState.moveBackward = true;
        if (e.code === 'KeyA') playerState.moveLeft = true;
        if (e.code === 'KeyD') playerState.moveRight = true;
        if (e.code === 'ShiftLeft') playerState.isSprinting = true;
        if (e.code === 'ControlLeft' || e.code === 'KeyC') { playerState.isSliding = true; playerState.slideTimer = 0; }
        if (e.code === 'KeyX') { playerState.isDiving = true; playerState.diveTimer = 0; }
        if (e.code === 'Space') { if (!playerState.isJumping) { playerState.velocity.y = playerState.jumpVelocity; playerState.isJumping = true; } }
        if (e.code === 'KeyQ') playerState.lean = -1;
        if (e.code === 'KeyE') playerState.lean = 1;
        if (e.code === 'KeyI') { import('./guns.js').then(m => m.inspectGun()); }
    });
    document.addEventListener('keyup', (e) => {
        if (e.code === 'KeyW') playerState.moveForward = false;
        if (e.code === 'KeyS') playerState.moveBackward = false;
        if (e.code === 'KeyA') playerState.moveLeft = false;
        if (e.code === 'KeyD') playerState.moveRight = false;
        if (e.code === 'ShiftLeft') playerState.isSprinting = false;
        if (e.code === 'ControlLeft' || e.code === 'KeyC') playerState.isSliding = false;
        if (e.code === 'KeyX') playerState.isDiving = false;
        if (e.code === 'KeyQ' || e.code === 'KeyE') playerState.lean = 0;
    });

    // Button wiring
    const btn = (id, down, up) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('touchstart', (e) => { e.preventDefault(); down(); });
        el.addEventListener('touchend', (e) => { e.preventDefault(); up(); });
        el.addEventListener('mousedown', down);
        el.addEventListener('mouseup', up);
        el.addEventListener('mouseleave', up);
    };
    btn('slide-btn', () => { playerState.isSliding = true; playerState.slideTimer = 0; }, () => { playerState.isSliding = false; });
    btn('dive-btn', () => { playerState.isDiving = true; playerState.diveTimer = 0; }, () => { playerState.isDiving = false; });
    btn('lean-left-btn', () => { playerState.lean = -1; }, () => { playerState.lean = 0; });
    btn('lean-right-btn', () => { playerState.lean = 1; }, () => { playerState.lean = 0; });
    document.getElementById('inspect-btn')?.addEventListener('click', () => { import('./guns.js').then(m => m.inspectGun()); });
    document.getElementById('shoot-btn')?.addEventListener('click', () => { import('./guns.js').then(m => m.shootGun()); });
    document.getElementById('grab-btn')?.addEventListener('click', () => { import('./hostage.js').then(m => m.toggleGrab()); });
}

export function updateMovement(delta) {
    // ===== LEAN =====
    const leanTarget = playerState.lean * 0.12;
    camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, leanTarget, delta * 15);

    // ===== FRICTION & VELOCITY =====
    const onGround = camera.position.y <= playerState.baseHeight;
    if (onGround && playerState.velocity.y <= 0) {
        playerState.velocity.y = 0;
        camera.position.y = playerState.baseHeight;
        playerState.isJumping = false;
    } else {
        playerState.velocity.y += playerState.gravity * delta;
    }

    if (playerState.isSliding && onGround) {
        if (playerState.slideTimer === 0) playerState.velocity.add(playerState.direction.clone().multiplyScalar(playerState.slideBoost));
        playerState.slideTimer += delta;
        playerState.velocity.x *= (1 - delta * 6);
        playerState.velocity.z *= (1 - delta * 6);
    } else {
        const accel = playerState.isSprinting ? playerState.sprintMultiplier : 1.0;
        const targetSpeed = playerState.maxSpeed * accel;
        const curSpeed = playerState.velocity.length();
        const blend = Math.min(delta * playerState.acceleration, 1);
        playerState.velocity.x = THREE.MathUtils.lerp(playerState.velocity.x, playerState.direction.x * targetSpeed, blend);
        playerState.velocity.z = THREE.MathUtils.lerp(playerState.velocity.z, playerState.direction.z * targetSpeed, blend);
        if (onGround) {
            const fric = Math.min(delta * playerState.friction, 1);
            playerState.velocity.x = THREE.MathUtils.lerp(playerState.velocity.x, 0, fric * 0.3);
            playerState.velocity.z = THREE.MathUtils.lerp(playerState.velocity.z, 0, fric * 0.3);
        }
    }

    if (playerState.isDiving) {
        playerState.diveTimer += delta;
        if (playerState.diveTimer < 0.4) {
            camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, 0.6, delta * 10);
            playerState.velocity.x += playerState.direction.x * 0.5;
            playerState.velocity.z += playerState.direction.z * 0.5;
        } else {
            camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, 0, delta * 8);
        }
    }

    // ===== WALK BOB =====
    const speed = Math.sqrt(playerState.velocity.x**2 + playerState.velocity.z**2);
    if (speed > 0.5 && onGround && !playerState.isSliding && !playerState.isDiving) {
        walkTimer += delta * speed * 0.8;
        const bobY = Math.abs(Math.sin(walkTimer)) * 0.04;
        const bobX = Math.cos(walkTimer * 0.5) * 0.02;
        camera.position.y = playerState.baseHeight + bobY;
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, bobX, delta * 20);
    } else if (!playerState.isDiving) {
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, playerState.baseHeight, delta * 12);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, delta * 20);
    }

    // ===== APPLY VELOCITY =====
    const vel = playerState.velocity.clone().multiplyScalar(delta);
    camera.position.add(vel);

    // ===== SLIDING CAMERA LOWER =====
    if (playerState.isSliding && onGround) {
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, playerState.baseHeight - 0.5, delta * 10);
    }

    // ===== LEG ANIMATION =====
    const leftLeg = playerBody.children[0];
    const rightLeg = playerBody.children[1];
    if (speed > 0.3 && onGround && !playerState.isSliding && !playerState.isDiving) {
        const stride = Math.sin(walkTimer);
        leftLeg.rotation.x = stride * 0.3;
        rightLeg.rotation.x = -stride * 0.3;
    } else {
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, delta * 10);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, delta * 10);
    }

    // ===== COLLISIONS =====
    const collidables = scene.children.filter(c => c.isMesh && c.userData?.collidable);
    for (const obj of collidables) {
        const box = new THREE.Box3().setFromObject(obj);
        box.expandByScalar(-0.1);
        const pos = camera.position.clone();
        if (box.containsPoint(pos)) {
            const push = box.getCenter(new THREE.Vector3()).sub(pos).normalize().multiplyScalar(0.3);
            camera.position.sub(push);
        }
    }
}
