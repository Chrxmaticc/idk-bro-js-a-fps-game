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
        if (e.code === 'KeyQ') playerState.lean = -1;
        if (e.code === 'KeyE') playerState.lean = 1;
        if (e.code === 'ControlLeft') playerState.isSliding = true;
        if (e.code === 'KeyZ') playerState.isDiving = true;
        if (e.code === 'Space') { e.preventDefault(); if (!playerState.isJumping) playerState.isJumping = true; }
    });
    document.addEventListener('keyup', (e) => {
        if (e.code === 'KeyW') playerState.moveForward = false;
        if (e.code === 'KeyS') playerState.moveBackward = false;
        if (e.code === 'KeyA') playerState.moveLeft = false;
        if (e.code === 'KeyD') playerState.moveRight = false;
        if (e.code === 'ShiftLeft') playerState.isSprinting = false;
        if (e.code === 'KeyQ' || e.code === 'KeyE') playerState.lean = 0;
        if (e.code === 'ControlLeft') playerState.isSliding = false;
        if (e.code === 'KeyZ') playerState.isDiving = false;
        if (e.code === 'Space') playerState.isJumping = false;
    });
}

export function updateMovement(delta) {
    const ps = playerState;
    const { velocity, direction } = ps;

    if (ps.isDiving) {
        ps.diveTimer += delta;
        if (ps.diveTimer > 1.2) { ps.isDiving = false; ps.diveTimer = 0; }
    } else if (ps.isSliding && (ps.moveForward || ps.moveBackward || ps.moveLeft || ps.moveRight)) {
        ps.slideTimer += delta;
        if (ps.slideTimer > 0.6) { ps.isSliding = false; ps.slideTimer = 0; }
    } else {
        ps.slideTimer = 0;
    }

    // Lean
    if (ps.lean !== 0) {
        camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, ps.lean * 0.35, delta * 8);
    } else {
        camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, 0, delta * 8);
    }

    // Movement input
    direction.set(0, 0, 0);
    if (ps.moveForward) direction.z -= 1;
    if (ps.moveBackward) direction.z += 1;
    if (ps.moveLeft) direction.x -= 1;
    if (ps.moveRight) direction.x += 1;
    direction.normalize();

    // Apply rotation to direction
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    camDir.y = 0; camDir.normalize();
    const camRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0,1,0)).normalize();
    const moveDir = new THREE.Vector3();
    moveDir.addScaledVector(camDir, -direction.z);
    moveDir.addScaledVector(camRight, direction.x);

    const onGround = ps.groundY === 0 && camera.position.y <= ps.baseHeight + 0.05;
    let targetSpeed = ps.maxSpeed;
    if (ps.isSprinting) targetSpeed *= ps.sprintMultiplier;
    if (ps.isSliding) targetSpeed *= 1.6;
    if (ps.isDiving) targetSpeed *= 1.2;

    const accel = onGround ? ps.acceleration : ps.acceleration * ps.airControl;
    const vel = velocity;

    if (moveDir.length() > 0) {
        vel.x = THREE.MathUtils.lerp(vel.x, moveDir.x * targetSpeed, accel * delta);
        vel.z = THREE.MathUtils.lerp(vel.z, moveDir.z * targetSpeed, accel * delta);
    } else {
        vel.x = THREE.MathUtils.lerp(vel.x, 0, ps.friction * delta);
        vel.z = THREE.MathUtils.lerp(vel.z, 0, ps.friction * delta);
    }

    // Gravity + jump
    if (onGround) {
        vel.y = 0;
        if (ps.isJumping) {
            vel.y = ps.jumpVelocity;
            ps.isJumping = false;
        }
    } else {
        vel.y += ps.gravity * delta;
    }

    // Apply velocity
    camera.position.x += vel.x * delta;
    camera.position.y += vel.y * delta;
    camera.position.z += vel.z * delta;

    // Ground collision
    if (camera.position.y < ps.baseHeight) {
        camera.position.y = ps.baseHeight;
        vel.y = 0;
    }

    // Walk bob
    const speed = Math.sqrt(vel.x*vel.x + vel.z*vel.z);
    walkTimer += delta * speed * 1.2;
    const bob = Math.sin(walkTimer) * 0.03 * Math.min(speed / ps.maxSpeed, 1);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, ps.baseHeight + bob, delta * 12);

    // Player body follows camera rotation on Y
    playerBody.rotation.y = euler.y;
}
