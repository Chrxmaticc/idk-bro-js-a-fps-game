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
        if (e.code === 'Space') { playerState.isJumping = true; setTimeout(() => playerState.isJumping = false, 100); }
        if (e.code === 'KeyC') { playerState.isSliding = true; playerState.slideTimer = 0.8; }
        if (e.code === 'KeyQ') playerState.lean = -1;
        if (e.code === 'KeyE') playerState.lean = 1;
        if (e.code === 'ControlLeft') { playerState.isDiving = true; playerState.diveTimer = 1.2; }
    });
    document.addEventListener('keyup', (e) => {
        if (e.code === 'KeyW') playerState.moveForward = false;
        if (e.code === 'KeyS') playerState.moveBackward = false;
        if (e.code === 'KeyA') playerState.moveLeft = false;
        if (e.code === 'KeyD') playerState.moveRight = false;
        if (e.code === 'ShiftLeft') playerState.isSprinting = false;
        if (e.code === 'KeyC') playerState.isSliding = false;
        if (e.code === 'KeyQ' || e.code === 'KeyE') playerState.lean = 0;
        if (e.code === 'ControlLeft') playerState.isDiving = false;
    });

    document.addEventListener('contextmenu', e => e.preventDefault());

    // ===== BUTTONS =====
    document.getElementById('slide-btn').addEventListener('touchstart', (e) => { e.preventDefault(); playerState.isSliding = true; playerState.slideTimer = 0.8; });
    document.getElementById('slide-btn').addEventListener('touchend', (e) => { e.preventDefault(); playerState.isSliding = false; });
    document.getElementById('dive-btn').addEventListener('touchstart', (e) => { e.preventDefault(); playerState.isDiving = true; playerState.diveTimer = 1.2; });
    document.getElementById('dive-btn').addEventListener('touchend', (e) => { e.preventDefault(); playerState.isDiving = false; });
    document.getElementById('lean-left-btn').addEventListener('touchstart', (e) => { e.preventDefault(); playerState.lean = -1; });
    document.getElementById('lean-left-btn').addEventListener('touchend', (e) => { e.preventDefault(); playerState.lean = 0; });
    document.getElementById('lean-right-btn').addEventListener('touchstart', (e) => { e.preventDefault(); playerState.lean = 1; });
    document.getElementById('lean-right-btn').addEventListener('touchend', (e) => { e.preventDefault(); playerState.lean = 0; });
}

export function updateMovement(delta) {
    if (!playerGroup || !camera) return;

    const state = playerState;
    const cameraForward = new THREE.Vector3();
    camera.getWorldDirection(cameraForward);
    cameraForward.y = 0;
    cameraForward.normalize();

    const cameraRight = new THREE.Vector3();
    cameraRight.crossVectors(cameraForward, new THREE.Vector3(0, 1, 0)).normalize();

    const input = new THREE.Vector3(0, 0, 0);
    if (state.moveForward) input.add(cameraForward);
    if (state.moveBackward) input.sub(cameraForward);
    if (state.moveLeft) input.sub(cameraRight);
    if (state.moveRight) input.add(cameraRight);

    const isGrounded = camera.position.y <= state.baseHeight + 0.05;
    if (isGrounded && state.velocity.y < 0) {
        state.velocity.y = 0;
        camera.position.y = state.baseHeight;
    }

    if (isGrounded) {
        state.velocity.x = state.velocity.z = 0;
        let targetSpeed = state.maxSpeed;
        if (state.isSprinting) targetSpeed *= state.sprintMultiplier;
        if (state.isSliding) targetSpeed *= state.slideBoost;
        if (state.isDiving) targetSpeed *= 1.3;

        if (input.length() > 0) {
            input.normalize();
            state.velocity.x += input.x * state.acceleration * delta;
            state.velocity.z += input.z * state.acceleration * delta;
            const speed = Math.sqrt(state.velocity.x**2 + state.velocity.z**2);
            if (speed > targetSpeed) {
                const scale = targetSpeed / speed;
                state.velocity.x *= scale;
                state.velocity.z *= scale;
            }
        } else {
            const dec = Math.exp(-state.friction * delta);
            state.velocity.x *= dec;
            state.velocity.z *= dec;
        }

        // Slide friction
        if (state.isSliding) {
            state.slideTimer -= delta;
            if (state.slideTimer <= 0) { state.isSliding = false; state.slideTimer = 0; }
            const slideDec = Math.exp(-state.friction * 0.3 * delta);
            state.velocity.x *= slideDec;
            state.velocity.z *= slideDec;
        }

        // Dive friction
        if (state.isDiving) {
            state.diveTimer -= delta;
            if (state.diveTimer <= 0) { state.isDiving = false; state.diveTimer = 0; }
            state.velocity.y -= 0.5;
        }

        if (state.isJumping) { state.velocity.y = state.jumpVelocity; state.isJumping = false; }
    } else {
        if (input.length() > 0) {
            input.normalize();
            state.velocity.x += input.x * state.acceleration * state.airControl * delta;
            state.velocity.z += input.z * state.acceleration * state.airControl * delta;
            const speed = Math.sqrt(state.velocity.x**2 + state.velocity.z**2);
            const airMax = state.maxSpeed * state.sprintMultiplier;
            if (speed > airMax) { const s = airMax / speed; state.velocity.x *= s; state.velocity.z *= s; }
        }
    }

    state.velocity.y += state.gravity * delta;
    playerGroup.position.x += state.velocity.x * delta;
    playerGroup.position.z += state.velocity.z * delta;
    camera.position.y += state.velocity.y * delta;

    if (camera.position.y < state.baseHeight) {
        camera.position.y = state.baseHeight;
        state.velocity.y = 0;
    }
    if (camera.position.y > state.baseHeight + 0.1 && !state.isJumping) {
        // falling
    }

    // ===== LEG ANIMATION =====
    const speed = Math.sqrt(state.velocity.x**2 + state.velocity.z**2);
    const leftLeg = playerBody.children[0];
    const rightLeg = playerBody.children[1];
    if (isGrounded && speed > 0.5) {
        walkTimer += delta * speed * 1.5;
        leftLeg.rotation.x = Math.sin(walkTimer) * 0.5;
        rightLeg.rotation.x = Math.sin(walkTimer + Math.PI) * 0.5;
        leftLeg.position.y = -0.42 + Math.abs(Math.sin(walkTimer)) * 0.03;
        rightLeg.position.y = -0.42 + Math.abs(Math.sin(walkTimer + Math.PI)) * 0.03;
    } else {
        walkTimer = 0;
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, delta * 15);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, delta * 15);
        leftLeg.position.y = THREE.MathUtils.lerp(leftLeg.position.y, -0.42, delta * 15);
        rightLeg.position.y = THREE.MathUtils.lerp(rightLeg.position.y, -0.42, delta * 15);
    }

    // ===== HEAD BOB =====
    if (isGrounded && speed > 1) {
        const bobFreq = state.isSprinting ? 14 : 10;
        const bobAmp = state.isSprinting ? 0.04 : 0.025;
        const bob = Math.sin(walkTimer * bobFreq * 0.1) * bobAmp;
        camera.position.y = state.baseHeight + bob;
    }

    // ===== SLIDE VISUAL =====
    if (state.isSliding) {
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, state.baseHeight - 0.5, delta * 8);
        camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, 0, delta * 8);
    }
    if (state.isDiving) {
        camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, -0.5, delta * 6);
    } else if (!state.isSliding) {
        camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, 0, delta * 10);
    }
    if (state.isSliding || state.isDiving) {
        playerBody.visible = false;
    } else {
        playerBody.visible = true;
    }

    // ===== LEAN =====
    const targetLean = state.lean * 0.18;
    camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, targetLean, delta * 6);

    // ===== LOOK — sync euler from camera quaternion =====
    // Actually just keep euler in sync
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
}
