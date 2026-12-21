import * as THREE from 'three';

let gunMesh, muzzleFlash, flashMesh, slideMesh;
let ammo = 7;
const maxAmmo = 7;
let canShoot = true;
let recoilKick = 0;
let slideOffset = 0;
let isInspecting = false;
let inspectTimer = 0;
let bulletTracer = null;

export function setupGun(camera) {
    gunMesh = new THREE.Group();
    
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.25, envMapIntensity: 1.0 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.95, roughness: 0.15, envMapIntensity: 1.2 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.85, metalness: 0.0 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x6e6e72, metalness: 0.95, roughness: 0.2, envMapIntensity: 1.4 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8a030, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.2 });

    // Slide
    slideMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), metalMat);
    slideMesh.position.set(0, 0, -0.2);
    slideMesh.castShadow = true;

    // Frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.35), darkMetal);
    frame.position.set(0, -0.07, -0.15);
    frame.castShadow = true;

    // Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.1), gripMat);
    grip.position.set(0, -0.2, 0.05);
    grip.rotation.x = -Math.PI / 8;

    // Trigger Guard
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.12), metalMat);
    triggerGuard.position.set(0, -0.12, -0.05);

    // Front Sight
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.025, 0.01), steelMat);
    frontSight.position.set(0, 0.045, -0.42);
    gunMesh.add(frontSight);

    // Rear Sight
    const rearSightL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.025, 0.01), steelMat);
    rearSightL.position.set(-0.025, 0.045, -0.18);
    const rearSightR = rearSightL.clone(); rearSightR.position.x = 0.025;
    gunMesh.add(rearSightL, rearSightR);

    // Muzzle Flash light
    muzzleFlash = new THREE.PointLight(0xffaa00, 0, 3);
    muzzleFlash.position.set(0, 0, -0.45);
    flashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffdd44, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending }));
    flashMesh.position.copy(muzzleFlash.position);
    flashMesh.visible = false;

    // Bullet tracer (small stretched cube)
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffffaa, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    bulletTracer = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.5), tracerMat);
    bulletTracer.visible = false;
    gunMesh.add(bulletTracer);

    gunMesh.add(slideMesh, frame, grip, triggerGuard, muzzleFlash, flashMesh);
    
    gunMesh.position.set(0.25, -0.25, -0.5);
    camera.add(gunMesh);
}

export function shootGun() {
    if (!canShoot || ammo <= 0 || isInspecting) return;
    
    ammo--;
    document.getElementById('ammo').innerText = ammo;
    canShoot = false;
    
    recoilKick = 0.08;
    slideOffset = 0.06; 
    muzzleFlash.intensity = 3;
    flashMesh.visible = true;
    bulletTracer.visible = true;
    bulletTracer.position.set(0, 0, -0.45);
    
    setTimeout(() => {
        muzzleFlash.intensity = 0;
        flashMesh.visible = false;
        bulletTracer.visible = false;
        canShoot = true;
    }, 150);

    if (ammo <= 0) setTimeout(reload, 400);
}

function reload() {
    setTimeout(() => {
        ammo = maxAmmo;
        document.getElementById('ammo').innerText = ammo;
    }, 1200); 
}

export function inspectGun() {
    if (isInspecting) return;
    isInspecting = true;
    inspectTimer = 0;
}

export function updateGun(delta) {
    if (isInspecting) {
        inspectTimer += delta;
        gunMesh.position.x = THREE.MathUtils.lerp(gunMesh.position.x, 0, delta * 10);
        gunMesh.position.y = THREE.MathUtils.lerp(gunMesh.position.y, -0.2, delta * 10);
        gunMesh.position.z = THREE.MathUtils.lerp(gunMesh.position.z, -0.4, delta * 10);
        gunMesh.rotation.y += delta * 4;
        gunMesh.rotation.x = Math.sin(inspectTimer * 3) * 0.5;
        
        if (inspectTimer > 2.5) {
            isInspecting = false;
            gunMesh.rotation.set(0, 0, 0);
            gunMesh.position.set(0.25, -0.25, -0.5);
        }
        return;
    }

    // Recoil
    if (recoilKick > 0) {
        gunMesh.position.z += recoilKick;
        gunMesh.rotation.x = recoilKick * 1.5;
        recoilKick -= delta * 3;
    } else {
        gunMesh.position.z = THREE.MathUtils.lerp(gunMesh.position.z, -0.5, delta * 15);
        gunMesh.rotation.x = THREE.MathUtils.lerp(gunMesh.rotation.x, 0, delta * 15);
    }

    // Slide return
    if (slideOffset > 0) {
        slideMesh.position.z += slideOffset * delta * 10;
        slideOffset -= delta * 3;
    } else {
        slideMesh.position.z = THREE.MathUtils.lerp(slideMesh.position.z, -0.2, delta * 20);
    }

    // Bullet tracer flight
    if (bulletTracer.visible) {
        bulletTracer.position.z -= delta * 12;
        bulletTracer.material.opacity -= delta * 4;
    }
    
    // Idle Sway
    const time = Date.now() * 0.002;
    const swayX = Math.sin(time) * 0.005;
    const swayY = Math.cos(time * 0.5) * 0.005;
    
    gunMesh.position.x = THREE.MathUtils.lerp(gunMesh.position.x, 0.25 + swayX, delta * 10);
    gunMesh.position.y = THREE.MathUtils.lerp(gunMesh.position.y, -0.25 + swayY, delta * 10);
}
