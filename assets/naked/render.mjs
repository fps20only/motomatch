import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { views } from "../../shared/site.ts";

const dir = fileURLToPath(new URL(".", import.meta.url));
const output = fileURLToPath(
	new URL("../../public/images/angles/", import.meta.url),
);

const data = readFileSync(`${dir}MotoMatch-Naked.glb`);
assert.equal(data.readUInt32LE(8), data.length);
const l = data.readUInt32LE(12),
	doc = JSON.parse(data.subarray(20, 20 + l).toString());
const raw = (i) => {
	const a = doc.accessors[i],
		v = doc.bufferViews[a.bufferView];
	return new (a.componentType === 5123 ? Uint16Array : Float32Array)(
		data.buffer,
		data.byteOffset + l + 28 + v.byteOffset,
		a.count * (a.type === "SCALAR" ? 1 : a.type === "VEC2" ? 2 : 3),
	);
};
const pos = [],
	ns = [],
	mat = [];
for (const part of doc.meshes[0].primitives) {
	const id = part.material;
	const wheel = id >= 13 && id <= 16 ? raw(part.attributes.TEXCOORD_0) : null;
	const vert = raw(part.attributes.POSITION),
		norm = raw(part.attributes.NORMAL);
	for (const v of raw(part.indices)) {
		assert(v * 3 + 2 < vert.length);
		const xyz = vert.slice(v * 3, v * 3 + 3),
			nm = norm.slice(v * 3, v * 3 + 3);
		assert(Math.abs(Math.hypot(...nm) - 1) < 1e-4);
		assert(xyz.every(Number.isFinite));
		pos.push(...xyz);
		ns.push(...nm);
		if (wheel) assert(Number.isFinite(wheel[2 * v] + wheel[2 * v + 1]));
		mat.push(id, wheel?.[2 * v] ?? 0, wheel?.[2 * v + 1] ?? 0);
	}
}
assert(pos.length > 0 && pos.length / 9 < 18806);
console.log("GLB validated", pos.length / 9);
const payload = Buffer.concat(
	[
		new Float32Array(pos),
		new Float32Array(ns),
		new Float32Array(mat),
		Uint32Array.from({ length: pos.length / 3 }, (_, i) => i),
	].map((a) => Buffer.from(a.buffer)),
);

const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
	const p = await b.newPage({ viewport: { width: 1410, height: 510 } });
	p.on("pageerror", (e) => console.log(e.message.slice(0, 200)));
	await p.evaluate(() => {
		const cvs = document.createElement("canvas"),
			gl = cvs.getContext("webgl2", {
				alpha: true,
				antialias: true,
				preserveDrawingBuffer: true,
			});
		if (!gl) throw Error("WebGL unavailable");
		const pr = gl.createProgram();
		for (const [type, src] of [
			[
				gl.VERTEX_SHADER,
				`#version 300 es
 in vec3 pos; in vec3 normal; in vec3 uv;
 uniform mat3 view; uniform float scale; uniform vec2 center;
 out vec3 texcoord; out vec3 norm; out vec3 v;out vec3 model;
 void main(){
   vec3 t=view*pos;
   gl_Position=vec4((t.xy-center)*vec2(.70,1.)*scale,-t.z*.4,1.-t.z*.064);
   norm=view*normal;v=t;model=pos;texcoord=uv;
 }`,
			],
			[
				gl.FRAGMENT_SHADER,
				`#version 300 es
 precision highp float;
 in vec3 texcoord;in vec3 norm;in vec3 v;in vec3 model;
 uniform sampler2D tire,rotor,sprocket,chain,rubber;uniform float variant;
 out vec4 pixel;
 void main(){ vec3 n=normalize(norm);
 int m=int(texcoord.x+.5);
 bool painted=m==1 || m==8;
 vec3 steel=vec3(.585,.655,.765);
 vec3 accent=variant<.5?steel:vec3(.11,.345,1.);
 vec3 base=vec3(.145,.177,.223);
 if(m==0)base=vec3(.115,.132,.17);
 if(m==1)base=accent;
 if(m==3)base=vec3(.326,.374,.454);
 if(m==4)base=vec3(.58,.64,.715);
 if(m==5)base=vec3(.70,.75,.812);
 if(m==8)base=accent*.65;
 vec3 light=normalize(vec3(-.68,.98,.44));
 float diff=dot(n,light);
 float top=max(0.,n.y);
 float side=max(0.,dot(n,normalize(vec3(.86,.61,-.3))));
 float spec=pow(max(0.,dot(n,normalize(vec3(-.26,.78,.62)))),9.)*.23;
 float edge=pow(1.-abs(n.z),3.)*(painted?.085:.066);
 float lit=.69+.35*diff+.205*top+.19*side;

 vec3 finalColor=clamp(base*lit+spec*(m==0?.23:painted?.68:.49)+edge,0.,1.);
 if(m==6)finalColor=vec3(.925,.963,1.);
 if(m==7)finalColor=vec3(.98,.185,.092);
 if(m==9 || m==10){
   vec3 refl=reflect(vec3(0.,0.,-1.),n);
   float env=smoothstep(-.05,.35,refl.y);
   float spot=pow(max(0.,dot(refl,normalize(vec3(-.48,.63,.58)))),15.);
   float glint=smoothstep(.55,.95,-refl.y);
   vec3 glass=mix(vec3(.11,.155,.235),vec3(.465,.616,.78),env);
   finalColor=glass + .6*spot + .32*glint + .18*edge;
   if(m==10)finalColor=mix(finalColor,vec3(.78,.865,.93),.53)+.14*pow(abs(refl.x),1.2)+.18*smoothstep(.03,.52,-refl.y);
 }
 if(m==10){
 vec2 p=vec2(model.x,(model.y-.358-.105*(model.z-.468))*.99453);
 float g=exp(-dot(p/vec2(.032,.029),p/vec2(.032,.029)));
 float halo=exp(-dot(p,p)/.00325);
 float lightness=(.39*g+.17*halo)*(.7+.30*abs(n.z));
 finalColor=mix(finalColor,vec3(.994,.986,.96),lightness);
 }
 if(m==11) finalColor=vec3(.895,.918,.94)*(.89+.11*max(0.,n.z));
 if(m==12){
 vec3 rel=model-vec3(0.,0.529,0.412);
 vec2 uv=vec2(.5-rel.x/.152,.5-dot(rel,vec3(0.,.819152044,.573576436))/.0855);
 float sky = 1.-smoothstep(.0,.83,uv.y);
 float band = exp(-pow(abs(uv.y+.48*uv.x-.43-n.x*.15)*3.9,2.));
 float grazing = pow(1.-abs(n.z),2.);
 finalColor=vec3(.039,.054,.072)+vec3(.038,.05,.068)*sky+vec3(.064,.074,.091)*band+.115*grazing;
 }
 if(m==13){
 vec2 st=texcoord.yz;
 vec3 bump=texture(rubber,st).rgb*2.-1.;
 float tread=texture(tire,st).r;
 float shade=.4+.65*tread+.26*bump.y+.08*bump.x;
 finalColor=vec3(.132,.152,.19)*shade*lit+edge*.69+.08*spec;
 }
 if(m>=14 && m<=16){
 vec4 paint=m==14?texture(rotor,texcoord.yz):m==15?texture(sprocket,texcoord.yz):texture(chain,texcoord.yz);
 if(paint.a<.5)discard;
 finalColor=paint.rgb*(.48+.39*lit)+edge+.19*spec;
 }
 if(m==18){
 float sheen=pow(max(0.,dot(n,normalize(vec3(-.44,.34,.82)))),15.);
 finalColor=vec3(.445,.456,.474)*lit+edge+.26*sheen+.35*spec;
 }
 if(m==17)finalColor=vec3(.99,.52,.085);
 pixel=vec4(finalColor,1.);
 }`,
			],
		]) {
			const sh = gl.createShader(type);
			gl.shaderSource(sh, src);
			gl.compileShader(sh);
			if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
				throw Error(gl.getShaderInfoLog(sh));
			gl.attachShader(pr, sh);
		}
		gl.linkProgram(pr);
		if (!gl.getProgramParameter(pr, gl.LINK_STATUS))
			throw Error(gl.getProgramInfoLog(pr));
		gl.useProgram(pr);
		gl.enable(gl.DEPTH_TEST);
		window.drawBikes = async ({ src, width, maps }) => {
			for (const [j, key] of [
				"tire",
				"rotor",
				"sprocket",
				"chain",
				"rubber",
			].entries()) {
				const img = new Image();
				img.src = `data:image/png;base64,${maps[j]}`;
				await img.decode();
				gl.activeTexture(gl.TEXTURE0 + j);
				gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
				gl.texImage2D(
					gl.TEXTURE_2D,
					0,
					gl.RGBA,
					gl.RGBA,
					gl.UNSIGNED_BYTE,
					img,
				);
				gl.generateMipmap(gl.TEXTURE_2D);
				gl.uniform1i(gl.getUniformLocation(pr, key), j);
			}

			const bin = Uint8Array.from(atob(src), (s) => s.charCodeAt(0)),
				size = bin.byteLength / 40;
			const offsets = [0, 12, 24, 36, 40];
			const gltf = {
				accessors: [{}, {}, {}, { count: size, componentType: 5125 }],
			};
			const raw = (i) => bin.subarray(size * offsets[i], size * offsets[i + 1]);
			const buffers = [];
			for (const [i, name] of ["pos", "normal", "uv", "indices"].entries()) {
				const a = gltf.accessors[i],
					target = i === 3 ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
				const buf = gl.createBuffer();
				buffers.push(buf);
				gl.bindBuffer(target, buf);
				gl.bufferData(target, raw(i), gl.STATIC_DRAW);
				if (i === 3) continue;
				const attr = gl.getAttribLocation(pr, name);
				gl.enableVertexAttribArray(attr);
				gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, 0, a.byteOffset || 0);
			}
			cvs.width = 1280;
			cvs.height = 896;
			gl.viewport(0, 0, 1280, 896);
			const scale = 1.35;
			gl.uniform2f(gl.getUniformLocation(pr, "center"), 0, -0.01);
			gl.uniform1f(gl.getUniformLocation(pr, "scale"), scale);
			const results = [];
			for (const variant of [0, 1])
				for (let i = 0; i < 8; i++) {
					const a = Math.PI * (0.5 - i * 0.25),
						sx = Math.sin(a),
						cx = Math.cos(a),
						e = 0.135,
						sy = Math.sin(e),
						cy = Math.cos(e);
					gl.uniformMatrix3fv(gl.getUniformLocation(pr, "view"), false, [
						cx,
						-sx * sy,
						sx * cy,
						0,
						cy,
						sy,
						-sx,
						-cx * sy,
						cx * cy,
					]);
					gl.uniform1f(gl.getUniformLocation(pr, "variant"), variant);
					gl.clearColor(0, 0, 0, 0);
					gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
					gl.drawElements(
						gl.TRIANGLES,
						gltf.accessors[3].count,
						gltf.accessors[3].componentType,
						0,
					);
					const out = document.createElement("canvas");
					const w = width,
						h = w * 0.7;
					out.width = w;
					out.height = h;
					const ctx = out.getContext("2d");
					ctx.imageSmoothingQuality = "high";
					ctx.drawImage(cvs, 0, 0, w, h);
					{
						const c = ctx.getImageData(0, 0, out.width, out.height).data;
						let a = w,
							b = 0,
							t = h,
							d = 0;
						for (let j = 3; j < c.length; j += 4) {
							if (c[j] < 80) continue;
							const x = (j >> 2) % w,
								y = Math.floor((j >> 2) / w);
							a = Math.min(x, a);
							b = Math.max(x, b);
							t = Math.min(y, t);
							d = Math.max(y, d);
						}
						if (
							a < 3 ||
							t < 3 ||
							b > (w === 480 ? 476 : 237) ||
							d > (h === 336 ? 332 : 165)
						)
							throw Error([variant, i, a, b, t, d].join(" "));
					}
					const file = out.toDataURL("image/webp", w === 480 ? 0.94 : 0.91);
					results.push([variant, i, file.split(",")[1]]);
				}
			for (const buffer of buffers) gl.deleteBuffer(buffer);
			return results;
		};
	});
	for (const size of [240, 480]) {
		const src = payload.toString("base64");
		const images = await p.evaluate((arg) => window.drawBikes(arg), {
			width: size,
			src,
			maps: ["tread", "rotor", "sprocket", "chain", "rubber-normal"].map((n) =>
				readFileSync(`${dir}${n}.png`, "base64"),
			),
		});
		const folder = output + size;
		mkdirSync(folder, { recursive: true });
		for (const [v, i, bytes] of images)
			writeFileSync(
				`${folder}/${views[i]}${v ? "-active" : ""}.webp`,
				Buffer.from(bytes, "base64"),
			);
	}
	console.log("32 WebP files generated in", output);
} finally {
	await b.close();
}
