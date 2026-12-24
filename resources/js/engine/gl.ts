/** Thin layer over WebGL2: programs, textures and their reuse */

export interface Target {
    texture: WebGLTexture;
    framebuffer: WebGLFramebuffer;
    width: number;
    height: number;
}

export interface CompiledProgram {
    program: WebGLProgram;
    uniforms: Map<string, WebGLUniformLocation>;
    lastUse: number;
}

export interface PendingProgram {
    program: WebGLProgram;
    vertex: WebGLShader;
    fragment: WebGLShader;
}

const VERTEX = `#version 300 es
out vec2 nm_uv;
void main() {
    // One triangle bigger than the screen
    nm_uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(nm_uv * 2.0 - 1.0, 0.0, 1.0);
}`;

export class GL {
    readonly gl: WebGL2RenderingContext;
    readonly empty: WebGLTexture;
    readonly maxSize: number;
    /** 16 bit textures: no visible steps in loops and gradients */
    readonly isFloat: boolean;
    private parallel: { COMPLETION_STATUS_KHR: number } | null;
    private free = new Map<string, Target[]>();
    private targets = new Set<Target>();

    constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
        const gl = canvas.getContext('webgl2', {
            alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
            preserveDrawingBuffer: true, powerPreference: 'high-performance'
        }) as WebGL2RenderingContext | null;
        if (!gl) throw new Error('WebGL2 is not available in this browser');

        this.gl = gl;
        this.isFloat = !!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
        this.parallel = gl.getExtension('KHR_parallel_shader_compile');
        this.maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        gl.bindVertexArray(gl.createVertexArray());
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

        this.empty = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.empty);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        this.setSampling(gl.CLAMP_TO_EDGE);
    }

    // --- Programs ---

    /** The browser compiles in background: read the result only when isReady */
    startProgram(source: string): PendingProgram {
        const { gl } = this;
        const attach = (type: number, code: string) => {
            const shader = gl.createShader(type)!;
            gl.shaderSource(shader, code);
            gl.compileShader(shader);
            return shader;
        };
        const program = gl.createProgram();
        const pending = { program, vertex: attach(gl.VERTEX_SHADER, VERTEX), fragment: attach(gl.FRAGMENT_SHADER, source) };
        gl.attachShader(program, pending.vertex);
        gl.attachShader(program, pending.fragment);
        gl.linkProgram(program);
        return pending;
    }

    isReady({ program }: PendingProgram): boolean {
        return !this.parallel || this.gl.isContextLost() || this.gl.getProgramParameter(program, this.parallel.COMPLETION_STATUS_KHR);
    }

    /** @returns The program, or the log of the errors */
    finishProgram({ program, vertex, fragment }: PendingProgram): CompiledProgram | string {
        const { gl } = this;
        const isValid = gl.getProgramParameter(program, gl.LINK_STATUS);
        const log = isValid ? '' : gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program) || 'Unknown error';
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        if (!isValid) {
            gl.deleteProgram(program);
            return log;
        }

        const uniforms = new Map<string, WebGLUniformLocation>();
        for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
            const { name } = gl.getActiveUniform(program, i)!;
            uniforms.set(name, gl.getUniformLocation(program, name)!);
        }
        return { program, uniforms, lastUse: 0 };
    }

    // --- Textures ---

    private setSampling(wrap: number) {
        const { gl } = this;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    }

    /** A texture of this size: a free one if possible. Its content is undefined. */
    acquire(width: number, height: number): Target {
        const target = this.free.get(`${width}x${height}`)?.pop();
        if (target) return target;

        const { gl } = this;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, this.isFloat ? gl.RGBA16F : gl.RGBA8, width, height);
        this.setSampling(gl.MIRRORED_REPEAT); // Effects which move the image have no hard borders
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

        const created = { texture, framebuffer, width, height };
        this.targets.add(created);
        return created;
    }

    release(target: Target) {
        const key = `${target.width}x${target.height}`;
        const list = this.free.get(key) ?? [];
        list.push(target);
        this.free.set(key, list);
    }

    /** Delete the textures not used now, e.g. after a change of size */
    trim() {
        for (const list of this.free.values()) for (const target of list) this.destroy(target);
        this.free.clear();
    }

    private destroy(target: Target) {
        this.gl.deleteTexture(target.texture);
        this.gl.deleteFramebuffer(target.framebuffer);
        this.targets.delete(target);
    }

    clear(target: Target) {
        const { gl } = this;
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    /** Copy, also between different sizes */
    copy(from: Target, to: Target) {
        const { gl } = this;
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.framebuffer);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.framebuffer);
        gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    }

    createMediaTexture(): WebGLTexture {
        const texture = this.gl.createTexture();
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
        this.setSampling(this.gl.CLAMP_TO_EDGE);
        return texture;
    }

    upload(texture: WebGLTexture, source: TexImageSource) {
        const { gl } = this;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }

    get memory() {
        let bytes = 0;
        for (const { width, height } of this.targets) bytes += width * height * (this.isFloat ? 8 : 4);
        return { textures: this.targets.size, bytes };
    }

    dispose() {
        this.trim();
        for (const target of this.targets) this.destroy(target);
        this.gl.deleteTexture(this.empty);
    }
}
