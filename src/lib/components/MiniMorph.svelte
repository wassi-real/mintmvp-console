<script lang="ts">
	import { onMount } from 'svelte';
	import { orbHex } from '#lib/orbs.ts';

	let { color = 'violet' }: { color?: string } = $props();

	let host: HTMLDivElement;
	const tint = $derived(orbHex(color));

	const vertex = /* glsl */ `
		varying vec3 vNormal;
		varying vec3 vColor;
		uniform float u_time;
		uniform float u_progress;
		uniform vec3 u_color;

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
			vec3 x1 = x0 - i1 + C.xxx;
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
			p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
			vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
			m = m * m;
			return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
		}

		void main() {
			float noise = snoise(position * u_progress + u_time / 10.0);
			vec3 newPos = position * mix(0.72, 1.18, noise * 0.5 + 0.5);
			vNormal = normalize(normal);
			vColor = u_color;
			gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
		}
	`;

	const fragment = /* glsl */ `
		varying vec3 vNormal;
		varying vec3 vColor;
		void main() {
			vec3 lightDirection = normalize(vec3(0.25, 0.85, 0.55));
			float shade = clamp(dot(lightDirection, normalize(vNormal)) * 0.55 + 0.5, 0.15, 1.0);
			gl_FragColor = vec4(vColor * shade, 1.0);
		}
	`;

	onMount(() => {
		let stop = false;
		let release = () => {};

		void (async () => {
			const THREE = await import('three');
			if (stop) return;

			const scene = new THREE.Scene();
			const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
			camera.position.set(0, 0.1, 3.5);
			const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: false });
			renderer.setPixelRatio(1);
			renderer.setClearColor(0x000000, 0);
			renderer.outputColorSpace = THREE.SRGBColorSpace;
			host.appendChild(renderer.domElement);

			const material = new THREE.ShaderMaterial({
				vertexShader: vertex,
				fragmentShader: fragment,
				uniforms: {
					u_time: { value: 0 },
					u_progress: { value: 1.2 },
					u_color: { value: new THREE.Color(tint) }
				}
			});
			const geometry = new THREE.SphereGeometry(1, 48, 48);
			const sphere = new THREE.Mesh(geometry, material);
			scene.add(sphere);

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
				const elapsed = still ? 1.2 : clock.getElapsedTime();
				material.uniforms.u_color.value.set(tint);
				material.uniforms.u_time.value = elapsed;
				material.uniforms.u_progress.value = still ? 1.1 : 0.6 + (0.5 + 0.5 * Math.sin(elapsed * 0.7)) * 1.5;
				if (!still) sphere.rotation.y += 0.008;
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
				material.dispose();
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
	}
	.host :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
		background: transparent;
		box-shadow: none;
	}
</style>
