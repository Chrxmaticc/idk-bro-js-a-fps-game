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

export function setupMovement(pGroup, cam, rend, scene) {
    playerGroup = pGroup; camera = cam; renderer = rend;

    playerBody = new THREE.Group();
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a3b2c, roughness: 0.9 });
    const bootsMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), pantsMat);
    leftLeg.position.set(-0.15, -0.4, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), pantsMat);
    rightLeg.position.set(0.15, -0.4, 0);

    const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.3), bootsMat);
    leftBoot.position.set(0, -0.85, -0.05);
    leftLeg.add(leftBoot);
    const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.3), bootsMat);
    rightBoot.position.set(0, -0.85, -0.05);
    rightLeg.add(rightBoot);

    playerBody.add(leftLeg, rightLeg);
    camera.add(playerBody);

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
    } else if (ps.isSliding) {
        ps.slideTimer += delta;
        if (ps.slideTimer > 0.8) { ps.isSliding = false; ps.slideTimer = 0; }
    }

    euler.setFromQuaternion(camera.quaternion);
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(euler);
    const right = new THREE.Vector3(1, 0, 0).applyEuler(euler);
    direction.set(0, 0, 0);
    if (ps.moveForward) direction.add(forward);
    if (ps.moveBackward) direction.add(forward.clone().negate());
    if (ps.moveLeft) direction.add(right.clone().negate());
    if (ps.moveRight) direction.add(right);
    if (direction.lengthSq() > 0) direction.normalize();

    let targetSpeed = ps.maxSpeed;
    if (ps.isSprinting) targetSpeed *= ps.sprintMultiplier;
    if (ps.isSliding) targetSpeed *= ps.slideBoost;
    if (ps.isDiving) targetSpeed *= 0.4;

    const accel = ps.acceleration;
    const desiredVelocity = direction.clone().multiplyScalar(targetSpeed);
    const velocityDelta = desiredVelocity.sub(velocity.clone());
    velocity.add(velocityDelta.multiplyScalar(Math.min(accel * delta, 1)));

    const friction = (ps.isJumping || ps.isSliding) ? 0 : ps.friction;
    const airControl = (ps.isJumping || ps.isSliding) ? ps.airControl : 1;
    velocity.x -= velocity.x * friction * delta * airControl;
    velocity.z -= velocity.z * friction * delta * airControl;

    if (!ps.isJumping && !ps.isSliding && !ps.isDiving) {
        velocity.y += ps.gravity * delta;
    }

    if (ps.isJumping && !ps.wasJumping) {
        velocity.y = ps.jumpVelocity;
        ps.wasJumping = true;
    }

    const moveDelta = velocity.clone().multiplyScalar(delta);
    playerGroup.position.add(moveDelta);
    camera.position.set(
        playerGroup.position.x,
        playerGroup.position.y + ps.baseHeight,
        playerGroup.position.z
    );

    if (camera.position.y < ps.groundY + ps.baseHeight) {
        camera.position.y = ps.groundY + ps.baseHeight;
        velocity.y = 0;
        ps.isJumping = false;
        ps.wasJumping = false;
    }

    if (ps.lean !== 0) {
        camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, ps.lean * 0.15, 0.1);
    } else {
        camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, 0, 0.1);
    }

    walkTimer += delta * (ps.isSprinting ? 12 : 8);
    if (ps.moveForward || ps.moveBackward || ps.moveLeft || ps.moveRight) {
        const bobAmount = ps.isSprinting ? 0.04 : 0.02;
        camera.position.y += Math.sin(walkTimer) * bobAmount;
    }
}
