/* What the film needs from WebGL 2, and nothing more: programs, grey pictures, buffers, and places to draw into. */
export type GL = WebGL2RenderingContext;

export function must<T>(x: T | null | undefined, what: string): T {
  if (x == null) throw new Error(`webgl: ${what}`);
  return x;
}

export interface Program { use: () => void; put: (name: string, ...v: number[]) => void; many: (name: string, size: 1 | 4, v: number[]) => void; look: (name: string, unit: number, picture: WebGLTexture) => void }

export function program(gl: GL, vertex: string, fragment: string): Program {
  const made = must(gl.createProgram(), 'program');
  const part = (kind: number, source: string) => {
    const shader = must(gl.createShader(kind), 'shader');
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  };
  part(gl.VERTEX_SHADER, vertex);
  part(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(made);
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    let at = places.get(name);
    if (at === undefined) { at = gl.getUniformLocation(made, name); places.set(name, at); }
    return at;
  };
  let checked = false;
  return {
    use: () => {
      // asked only at the first use: the graphics card compiles all of them side by side until then
      if (!checked && !gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(`webgl: ${gl.getProgramInfoLog(made) ?? ''} ${(gl.getAttachedShaders(made) ?? []).map((s) => gl.getShaderInfoLog(s) ?? '').join(' ')}`);
      checked = true;
      gl.useProgram(made);
    },
    put: (name, a = 0, b, c, d) => {
      const at = place(name);
      if (b === undefined) gl.uniform1f(at, a);
      else if (c === undefined) gl.uniform2f(at, a, b);
      else if (d === undefined) gl.uniform3f(at, a, b, c);
      else gl.uniform4f(at, a, b, c, d);
    },
    many: (name, size, v) => { if (size === 1) gl.uniform1fv(place(name), v); else gl.uniform4fv(place(name), v); },
    look: (name, unit, picture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform1i(place(name), unit); },
  };
}

/** A grey picture, one byte to a point, sharp at any distance. */
export function grey(gl: GL, from: TexImageSource | { width: number; height: number; points: Uint8Array }, wrap: number = gl.CLAMP_TO_EDGE): WebGLTexture {
  const made = must(gl.createTexture(), 'texture');
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if ('points' in from) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, from.width, from.height, 0, gl.RED, gl.UNSIGNED_BYTE, from.points);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, from);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return made;
}

/** A place to draw into. Light is kept as it is where the card can (`fine`), or squeezed into bytes. */
export interface Sheet { width: number; height: number; picture: WebGLTexture; into: () => void; drop: () => void }
export function sheet(gl: GL, width: number, height: number, fine: boolean): Sheet {
  const picture = must(gl.createTexture(), 'texture'), frame = must(gl.createFramebuffer(), 'framebuffer');
  gl.bindTexture(gl.TEXTURE_2D, picture);
  if (fine) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const what of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, what, gl.LINEAR);
  for (const what of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, what, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('webgl: framebuffer');
  return {
    width, height, picture,
    into: () => { gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, width, height); },
    drop: () => { gl.deleteFramebuffer(frame); gl.deleteTexture(picture); },
  };
}

/** Points with their numbers, `sizes` of them to each attribute; with `per` they are one to a copy, not one to a corner. */
export interface Shape { draw: (count?: number) => void; fill: (v: Float32Array) => void }
export function shape(gl: GL, sizes: number[], corners: Float32Array, faces?: Uint16Array): Shape {
  const array = must(gl.createVertexArray(), 'vertex array'), buffer = must(gl.createBuffer(), 'buffer'), stride = sizes.reduce((a, b) => a + b, 0);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  let at = 0;
  sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, at * 4); at += n; });
  if (faces) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, must(gl.createBuffer(), 'buffer')); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  let have = corners.length / stride;
  return {
    draw: (count = faces ? faces.length : have) => { gl.bindVertexArray(array); if (faces) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); else gl.drawArrays(gl.TRIANGLES, 0, count); },
    fill: (v) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); have = v.length / stride; },
  };
}

/** The same little square drawn many times, each copy with its own numbers. */
export function copies(gl: GL, sizes: number[], each: Float32Array): Shape {
  const array = must(gl.createVertexArray(), 'vertex array'), buffer = must(gl.createBuffer(), 'buffer'), stride = sizes.reduce((a, b) => a + b, 0);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, must(gl.createBuffer(), 'buffer'));
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, each, gl.STATIC_DRAW);
  let at = 0;
  sizes.forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(i + 1, 1); at += n; });
  gl.bindVertexArray(null);
  let have = each.length / stride;
  return {
    draw: (count = have) => { if (!count) return; gl.bindVertexArray(array); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count); },
    fill: (v) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); have = v.length / stride; },
  };
}
