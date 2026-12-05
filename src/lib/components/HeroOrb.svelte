<script lang="ts">
	import { onMount } from 'svelte';

	let host: HTMLDivElement;

	const sphereVertex = /* glsl */ `
		varying vec2 vUv;
		varying vec3 v_color;
		varying vec3 v_normal;
		uniform float u_time;
		uniform float u_progress;

		vec3 hsv2rgb(vec3 c) {
			vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
			vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
			return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
		}

		vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
		vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

		float snoise(vec3 v) {
			const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
			const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
			vec3 i = floor(v + dot(v, C.yyy));
			vec3 x0 = v - i + dot(i, C.xxx);
			vec3 g = step(x0.yzx, x0.xyz);
			vec3 l = 1.0 - g;
			vec3 i1 = min(g.xyz, l.zxy);
			vec3 i2 = max(g.xyz, l.zxy);
			vec3 x1 = x0 - i1 + 1.0 * C.xxx;
			vec3 x2 = x0 - i2 + 2.0 * C.xxx;
			vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
			i = mod(i, 289.0);
			vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
			float n_ = 1.0 / 7.0;
			vec3 ns = n_ * D.wyz - D.xzx;
			vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
			vec4 x_ = floor(j * ns.z);
			vec4 y_ = floor(j - 7.0 * x_);
			vec4 x = x_ * ns.x + ns.yyyy;
			vec4 y = y_ * ns.x + ns.yyyy;
			vec4 h = 1.0 - abs(x) - abs(y);
			vec4 b0 = vec4(x.xy, y.xy);
			vec4 b1 = vec4(x.zw, y.zw);
			vec4 s0 = floor(b0) * 2.0 + 1.0;
			vec4 s1 = floor(b1) * 2.0 + 1.0;
			vec4 sh = -step(h, vec4(0.0));
			vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
			vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
			vec3 p0 = vec3(a0.xy, h.x);
			vec3 p1 = vec3(a0.zw, h.y);
			vec3 p2 = vec3(a1.xy, h.z);
			vec3 p3 = vec3(a1.zw, h.w);
			vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
			p0 *= norm.x;
			p1 *= norm.y;
			p2 *= norm.z;
			p3 *= norm.w;
			vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
			m = m * m;
			return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
		}

		vec3 displaced(vec3 p) {
			float noise = snoise(p * u_progress + u_time / 10.0);
			float scale = mix(0.68, 1.22, noise * 0.5 + 0.5);
			return p * scale;
		}

		void main() {
			vUv = uv;
			vec3 newPos = displaced(position);
			float eps = 0.035;
			vec3 nrm = normalize(cross(
				displaced(position + vec3(eps, 0.0, 0.0)) - newPos,
				displaced(position + vec3(0.0, eps, 0.0)) - newPos
			));
			float noise = snoise(position * u_progress + u_time / 10.0);
			v_color = hsv2rgb(vec3(0.76 + noise * 0.05, 0.58, 0.78));
			v_normal = nrm;
			gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
		}
	`;

	const sphereFragment = /* glsl */ `
		varying vec2 vUv;
		varying vec3 v_color;
		varying vec3 v_normal;

		void main() {
			vec3 skyColor = vec3(0.58, 0.40, 0.92);
			vec3 groundColor = vec3(0.07, 0.02, 0.14);
			vec3 lightDirection = normalize(vec3(0.25, 0.85, 0.55));
			float shade = clamp(dot(lightDirection, normalize(v_normal)) * 0.5 + 0.5, 0.0, 1.0);
			vec3 light = mix(groundColor, skyColor, shade);
			gl_FragColor = vec4(light * v_color, 1.0);
		}
	`;

	const particleVertex = /* glsl */ `
		uniform float u_time;
		void main() {
			vec3 p = position;
			p.y += 0.18 * (sin(p.y * 5.0 + u_time) * 0.5 + 0.5);
			p.z += 0.05 * (sin(p.y * 10.0 + u_time) * 0.5 + 0.5);
			vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
			gl_PointSize = 16.0 * (1.0 / -mvPosition.z);
			gl_Position = projectionMatrix * mvPosition;
		}
	`;

	const particleFragment = /* glsl */ `
		uniform float u_progress;
		void main() {
			vec2 uv = gl_PointCoord * 2.0 - 1.0;
			float mask = smoothstep(1.0, 0.35, dot(uv, uv));
			gl_FragColor = vec4(0.42, 0.26, 0.72, u_progress * mask);
		}
	`;

	function easeInOut(t: number) {
		return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
	}

	/** Same breath as the original timeline: out to a strong crumple, back to a soft one. */
	function morphAmount(elapsed: number) {
		const u = (elapsed % 14) / 14;
		const wave = u < 0.5 ? easeInOut(u / 0.5) : easeInOut((1 - u) / 0.5);
		return 0.45 + wave * 1.85;
	}

	onMount(() => {
		let stop = false;
		let release = () => {};

		void (async () => {
			const THREE = await import('three');
			if (stop) return;

			const scene = new THREE.Scene();
			const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
			camera.position.set(0, 0.05, 5.4);

			const renderer = new THREE.WebGLRenderer({
				alpha: true,
				antialias: true,
				premultipliedAlpha: false,
				powerPreference: 'high-performance'
			});
			renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
			renderer.setClearColor(0x000000, 0);
			renderer.outputColorSpace = THREE.SRGBColorSpace;
			renderer.domElement.style.background = 'transparent';
			host.appendChild(renderer.domElement);

			const material = new THREE.ShaderMaterial({
				vertexShader: sphereVertex,
				fragmentShader: sphereFragment,
				uniforms: {
					u_time: { value: 0 },
					u_progress: { value: 1.1 }
				}
			});
			const pointsMaterial = new THREE.ShaderMaterial({
				vertexShader: particleVertex,
				fragmentShader: particleFragment,
				transparent: true,
				depthWrite: false,
				blending: THREE.NormalBlending,
				uniforms: {
					u_time: { value: 0 },
					u_progress: { value: 0 }
				}
			});

			const geometry = new THREE.SphereGeometry(1, 128, 128);
			const sphere = new THREE.Mesh(geometry, material);
			scene.add(sphere);

			const count = 4200;
			const position = new Float32Array(count * 3);
			const inc = Math.PI * (3 - Math.sqrt(5));
			const offset = 2 / count;
			const radius = 2.05;
			for (let i = 0; i < count; i++) {
				const y = i * offset - 1 + offset / 2;
				const r = Math.sqrt(1 - y * y);
				const phi = i * inc;
				position[3 * i] = radius * Math.cos(phi) * r;
				position[3 * i + 1] = radius * y;
				position[3 * i + 2] = radius * Math.sin(phi) * r;
			}
			const particleGeometry = new THREE.BufferGeometry();
			particleGeometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
			const points = new THREE.Points(particleGeometry, pointsMaterial);
			scene.add(points);

			const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const clock = new THREE.Clock();
			let frame = 0;

			const fit = () => {
				const width = host.clientWidth || 1;
				const height = host.clientHeight || 1;
				camera.aspect = width / height;
				camera.updateProjectionMatrix();
				renderer.setSize(width, height, false);
			};

			const draw = () => {
				const elapsed = still ? 2.4 : clock.getElapsedTime();
				material.uniforms.u_time.value = elapsed;
				pointsMaterial.uniforms.u_time.value = elapsed;
				material.uniforms.u_progress.value = still ? 1.15 : morphAmount(elapsed);
				const fade = still ? 1 : Math.min(1, elapsed / 2.4);
				pointsMaterial.uniforms.u_progress.value = easeInOut(fade) * 0.28;
				if (!still) {
					points.rotation.y += 0.004;
					sphere.rotation.y += 0.0015;
					sphere.rotation.x = Math.sin(elapsed * 0.25) * 0.12;
				}
				renderer.render(scene, camera);
				if (!still) frame = requestAnimationFrame(draw);
			};

			const observer = new ResizeObserver(() => {
				fit();
				if (still) draw();
			});
			observer.observe(host);

			const teardown = () => {
				cancelAnimationFrame(frame);
				observer.disconnect();
				geometry.dispose();
				particleGeometry.dispose();
				material.dispose();
				pointsMaterial.dispose();
				renderer.dispose();
				renderer.domElement.remove();
			};

			if (stop) {
				teardown();
				return;
			}
			release = teardown;
			fit();
			draw();
		})();

		return () => {
			stop = true;
			release();
		};
	});
</script>

<div class="host" bind:this={host}></div>

<style>
	.host {
		width: 100%;
		height: 100%;
		border: 0;
		background: transparent;
		box-shadow: none;
	}
	.host :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
		outline: none;
		background: transparent;
		box-shadow: none;
		filter: drop-shadow(0 16px 18px rgb(20 6 40 / 0.45));
	}
</style>
