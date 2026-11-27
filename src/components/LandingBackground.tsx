import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_pointer;

float blob(vec2 uv, vec2 center, float radius) {
  vec2 d = uv - center;
  d.x *= u_resolution.x / max(u_resolution.y, 1.0);
  float dist2 = dot(d, d);
  return exp(-dist2 / (radius * radius));
}

void main() {
  vec2 uv = v_uv;
  // Slow 25-30s organic drift cycles
  float t1 = u_time * 0.22;
  float t2 = u_time * 0.19;
  float t3 = u_time * 0.25;

  // Subtle pointer lean
  vec2 lean = (u_pointer - 0.5) * 0.065;

  vec2 cTeal1 = vec2(0.18 + sin(t1) * 0.11, 0.78 + cos(t1 * 0.85) * 0.10) + lean * 0.9;
  vec2 cPeach1 = vec2(0.82 + cos(t2) * 0.12, 0.72 + sin(t2 * 0.9) * 0.11) + lean * 1.1;
  vec2 cTeal2 = vec2(0.62 + sin(t3 * 0.8 + 1.4) * 0.14, 0.22 + cos(t3) * 0.10) + lean * 0.75;
  vec2 cOrangeGlow = vec2(0.38 + cos(t1 * 0.7 + 2.1) * 0.13, 0.44 + sin(t2 * 0.8) * 0.12) + lean * 1.25;

  float wTeal = clamp(blob(uv, cTeal1, 0.42) + blob(uv, cTeal2, 0.46) * 0.85, 0.0, 1.0);
  float wPeach = clamp(blob(uv, cPeach1, 0.45), 0.0, 1.0);
  float wOrange = clamp(blob(uv, cOrangeGlow, 0.34), 0.0, 1.0);

  // Palette strictly from design tokens
  vec3 cream = vec3(0.9843, 0.9647, 0.9333);     // #FBF6EE
  vec3 paleTeal = vec3(0.8667, 0.9373, 0.9255);  // #DDEFEC
  vec3 palePeach = vec3(1.0000, 0.9020, 0.8392); // #FFE6D6
  vec3 vividOrange = vec3(1.0000, 0.4784, 0.2392); // #FF7A3D

  vec3 color = cream;
  color = mix(color, paleTeal, wTeal * 0.72);
  color = mix(color, palePeach, wPeach * 0.74);
  color = mix(color, vividOrange, wOrange * 0.065);

  gl_FragColor = vec4(color, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function LandingBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [useFallback, setUseFallback] = useState(Boolean(prefersReducedMotion));

  useEffect(() => {
    if (prefersReducedMotion) {
      setUseFallback(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      setUseFallback(true);
      return;
    }

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });

    if (!gl) {
      setUseFallback(true);
      return;
    }

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vert || !frag) {
      setUseFallback(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setUseFallback(true);
      return;
    }

    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setUseFallback(true);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const ptrLoc = gl.getUniformLocation(program, 'u_pointer');

    // Reduced internal resolution + DPR capped at 1.5
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const scale = 0.55;
      const w = Math.max(1, Math.floor(window.innerWidth * dpr * scale));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    // Pointer lean on desktop
    const targetPtr = { x: 0.5, y: 0.5 };
    const currentPtr = { x: 0.5, y: 0.5 };
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;

    const handlePointerMove = (e: PointerEvent) => {
      if (!isFinePointer) return;
      targetPtr.x = Math.min(1, Math.max(0, e.clientX / Math.max(window.innerWidth, 1)));
      targetPtr.y = Math.min(1, Math.max(0, 1 - e.clientY / Math.max(window.innerHeight, 1)));
    };

    if (isFinePointer) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
    }

    let rafId = 0;
    let lastTimestamp = performance.now();
    let elapsedSeconds = 0;

    const drawFrame = (now: number) => {
      const dt = Math.max(0, Math.min((now - lastTimestamp) / 1000, 0.1));
      lastTimestamp = now;
      elapsedSeconds += dt;

      currentPtr.x += (targetPtr.x - currentPtr.x) * 0.045;
      currentPtr.y += (targetPtr.y - currentPtr.y) * 0.045;

      gl.uniform1f(timeLoc, elapsedSeconds);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(ptrLoc, currentPtr.x, currentPtr.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (!document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        lastTimestamp = performance.now();
        if (!rafId) rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    setUseFallback(false);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (isFinePointer) {
        window.removeEventListener('pointermove', handlePointerMove);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
    };
  }, [prefersReducedMotion]);

  return (
    <motion.div
      aria-hidden="true"
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#FBF6EE]"
    >
      {useFallback ? (
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: '#FBF6EE',
            backgroundImage: [
              'radial-gradient(circle at 18% 22%, rgba(221, 239, 236, 0.85) 0%, transparent 48%)',
              'radial-gradient(circle at 82% 28%, rgba(255, 230, 214, 0.85) 0%, transparent 48%)',
              'radial-gradient(circle at 60% 80%, rgba(221, 239, 236, 0.72) 0%, transparent 50%)',
              'radial-gradient(circle at 38% 55%, rgba(255, 122, 61, 0.08) 0%, transparent 42%)',
            ].join(', '),
          }}
        />
      ) : (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}

      {/* 4% opacity film grain overlay */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </motion.div>
  );
}
