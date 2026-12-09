import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ColorEnvironment } from 'three/examples/jsm/environments/ColorEnvironment.js';

// TODO: REFACTOR - Encapsulate as Classes

/* 

----------------- Property Declarations ------------------------

*/

let scene : THREE.Scene | null = null;

// Camera
let camera : THREE.PerspectiveCamera | null = null;
const camPos = new THREE.Vector3(0, 0, 4);
const fov = 75;
const aspect = 2;
const near = 0.1;
const far = 10;

// Light
let light : THREE.PointLight | null = null;
const lightColor = 0xce9e00;
const lightInten = 10;

let renderer : THREE.WebGLRenderer | null = null;
const timer = new THREE.Timer()

// Cubes
let cubes : THREE.Object3D[] | null = null;
let cubePosies : THREE.Vector3[] = [];
const spacing = 0.75;
const geoWidth = 0.75;
const geoHeight = 0.75;
const geoDepth = 0.75;
const geometry = new THREE.BoxGeometry(geoWidth, geoHeight, geoDepth);
const material = new THREE.MeshPhongMaterial({color : 0x0d9945});

// Animations
let mixer : THREE.AnimationMixer | null = null;
let clips : THREE.AnimationClip[] | null = null;

// Interaction
let curCube : THREE.Object3D | null = null;
let curCubePos : THREE.Vector3 = new THREE.Vector3();
let controls : OrbitControls | null = null;
let isInteracting : boolean = false;
const waitDuration = 3;
var endTime = 0;

// Raycasts
let centerRay : THREE.Raycaster | null = null; // For cube animation
let centerPos = new THREE.Vector2(0, 0);

let raycast : THREE.Raycaster | null = null; // For user interaction
let mousePos = new THREE.Vector2(0, 0);

// let rayVisualizer : THREE.ArrowHelper | null = null; // DEBUG ONLY

function main() {

	/*

	---------------- Lifecycle ------------------

	*/

	async function init() {
		// Get canvas and create renderer
		const canvas = document.querySelector('#cube');
		if (canvas == null){
			console.error("canvas is null");
			return;
		}
		renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, canvas});
		renderer.setClearColor(0x000000, 0);

		// Camera
		camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
		camera.position.set(camPos.x, camPos.y, camPos.z);

		// Scene
		scene = new THREE.Scene();
		const pmremGenerator = new THREE.PMREMGenerator(renderer);
		scene.environment = pmremGenerator.fromScene(new ColorEnvironment( 0x202020 )).texture;
		
		// Light
		light = new THREE.PointLight(lightColor, lightInten);
		light.position.set(camera.position.x, camera.position.y, camera.position.z);

		scene.add(light);

		// Add Cubes
		generateCubes(scene);

		// Controls
		controls = new OrbitControls(camera, renderer.domElement);

		controls.cursorStyle = 'grab';
		// Disable undesired controls
		controls.enablePan = false;
		controls.enableZoom = false;
		// Auto Rotate Camera around target
		controls.autoRotate = true;
		controls.autoRotateSpeed = -0.5;

		controls.update();

		/* 
		
		------------------- Event Connections -------------------

		*/

		//----------------- Mouse movement
		document.addEventListener('mousemove', (event) => {
			event.preventDefault();
			mousePos.x = (event.clientX / window.innerWidth) * 2 - 1;
			mousePos.y = -(event.clientY / window.innerHeight) * 2 + 1;
		});

		// ---------------- Camera grab/move 'start' and 'end'

		// On interaction, stop rotation
		controls?.addEventListener('start', () => {
			// Stop rotation, update timer, set interaction bool
			if (controls == null) return;
			controls.autoRotate = false;

			timer.update();
			isInteracting = true;
		});

		controls?.addEventListener('end', () => {
			// Set end interaction time and set interaction bool
			if (timer == null) return;
			endTime = timer.getElapsed();
			isInteracting = false;
		});

		// Raycasts
		centerRay = new THREE.Raycaster(camera.position);
		raycast = new THREE.Raycaster(camera.position);

		animate();
	}

	init();

	/* 
	
	------------------- Main Loop -------------------

	*/

	// Render with animation
	function animate() {
		// Pre Checks
		if (
			camera == null || 
			controls == null || 
			renderer == null || 
			scene == null ||
			cubes == null
		) return;

		// Update Time
		var currentTime = 0;
		let deltaSeconds : number = 0;

		timer.update();
		currentTime = timer.getElapsed();
		deltaSeconds = timer.getDelta();

		// Update Mixer
		mixer?.update(deltaSeconds);

		// Check if resize
		if (resizeRenderToDisplaySize(renderer)){
			const canvas = renderer?.domElement;
			camera.aspect = canvas.clientWidth / canvas.clientHeight;
			camera.updateProjectionMatrix();
		}

		// Update controls and set light pos to current camera pos
		if (timer !== null && (!isInteracting) && (currentTime > endTime + waitDuration)){
			controls.autoRotate = true;
			currentTime = 0;
			endTime = 0;
		}
		
		controls.update();
		light?.position.set(camera.position.x, camera.position.y, camera.position.z);
		light?.rotation.set(camera.rotation.x, camera.rotation.y, camera.rotation.z);

		// TODO: Do I need both of these? 
		// Interaction and Center? Center ray is good for mobile. 
		// Mouse is expected for desktop/laptop enviros.
		// NOTE: Detect platform and enable accordingly?

		// Center Ray for Cube Animations
		// centerRay?.setFromCamera(centerPos, camera);
		// const centerInter = centerRay?.intersectObjects(cubes);
		// if (centerInter != null && centerInter.length > 0){
		// 	const hit = centerInter[0];
		// 	popCube(hit);
		// }

		// Interaction Ray
		raycast?.setFromCamera(mousePos, camera);
		const interac = raycast?.intersectObjects(cubes);
		if (interac != null && interac.length > 0){
			const hit = interac[0];
			popCube(hit);
		}

		resetCubes(cubes);
		
		renderer.render(scene, camera);

		requestAnimationFrame(animate);
	}
}

main();

/*

---------------------- Gen Utils -------------------------

*/

function generateCubes(scene : THREE.Scene) {
	const nx = 3, ny = 3, nz = 3;
	for (let x = 0; x < nx; x++) {
		for (let y = 0; y < ny; y++) {
			for (let z = 0; z < nz; z++) {
				const pos = new THREE.Vector3(
					(x - (nx - 1) / 2) * spacing,
					(y - (ny - 1) / 2) * spacing,
					(z - (nz - 1) / 2) * spacing
				);
				cubePosies.push(pos);
			}
		}
	}

	cubes = [];
	for (let index = 0; index < cubePosies.length; index++) {
		const cubePos = cubePosies[index];
		console.log(cubePos);
		const cube = new THREE.Mesh(geometry, material);
		cube.position.set(cubePos.x, cubePos.y, cubePos.z);
		scene.add(cube);
		cubes.push(cube);
	}
}


/*

---------------------- Animation Utils -------------------------

*/

function popCube(hit : THREE.Intersection) {
	curCube = hit.object;
	curCubePos = curCube.position;

	if (curCubePos.x == 0.75) {
		curCube.position.x += 0.25;
	}
	else if (curCubePos.x == -0.75) {
		curCube.position.x -= 0.25;
	}

	if (curCubePos.y == 0.75) {
		curCube.position.y += 0.25;
	}
	else if (curCubePos.y == -0.75) {
		curCube.position.y -= 0.25;
	}

	if (curCubePos.z == 0.75) {
		curCube.position.z += 0.25;
	}
	else if (curCubePos.z == -0.75) {
		curCube.position.z -= 0.25;
	}
}

function resetCubes(cubes : THREE.Object3D[]) {
	cubes.forEach((cube, index) => {
	if (cube != curCube) {
		const resPos = cubePosies[index];
		if (cube.position.distanceToSquared(resPos) > 0.001) {
			cube.position.lerp(resPos, 0.01);
		}
		else {
			cube.position.copy(resPos);
		}
	}
});
}


/*

---------------------- Utils -------------------------

*/

// Check canvas size against render size
function resizeRenderToDisplaySize(renderer : THREE.WebGLRenderer, maxPixelCount = 3840 * 2160) {
	const canvas = renderer.domElement;
	const pixelRatio = window.devicePixelRatio || 1;
	renderer.setPixelRatio(pixelRatio);

	const cssWidth = canvas.clientWidth;
	const cssHeight = canvas.clientHeight;
	const pixelCount = Math.floor(cssWidth * pixelRatio) * Math.floor(cssHeight * pixelRatio);
	const renderScale = pixelCount > maxPixelCount ? Math.sqrt(maxPixelCount / pixelCount) : 1;

	const targetWidth = Math.floor(cssWidth * pixelRatio * renderScale);
	const targetHeight = Math.floor(cssHeight * pixelRatio * renderScale);

	const needResize = canvas.width !== targetWidth || canvas.height !== targetHeight;
	if (needResize) {
	renderer.setSize(targetWidth / pixelRatio, targetHeight / pixelRatio, false);
	}
	return needResize;
}

