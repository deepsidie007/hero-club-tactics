import type {Glow} from "./gpuEffects335";
// Points share the existing WebGL context. Fragment shader draws pixel sparks, soft light and elongated shadows.
const vsrc=`attribute vec2 p;attribute float s;attribute vec3 c;attribute float a;attribute float k;uniform vec2 viewport;uniform float scale;uniform float limit;varying vec4 color;varying float kind;void main(){gl_Position=vec4(p/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);gl_PointSize=clamp(s*scale,1.,limit);color=vec4(c,a);kind=k;}`;
const fsrc=`precision mediump float;varying vec4 color;varying float kind;void main(){vec2 p=gl_PointCoord*2.-1.;float f;if(kind>1.5){f=pow(max(0.,1.-length(vec2(p.x,p.y*2.5))),1.5);}else if(kind>.5){f=1.-step(.85,max(abs(p.x),abs(p.y)));}else{f=pow(max(0.,1.-length(p)),1.8);}float a=color.a*f;gl_FragColor=vec4(color.rgb*a,a);}`;
export class GpuGlowRenderer{
 p:WebGLProgram; b:WebGLBuffer; attrs:number[]; viewport:WebGLUniformLocation|null;scale:WebGLUniformLocation|null;limit:WebGLUniformLocation|null;max:number;
 constructor(private gl:WebGLRenderingContext){
  const p=gl.createProgram(),b=gl.createBuffer();if(!p||!b)throw Error("glow resources");this.p=p;this.b=b;
  for(const [t,source] of [[gl.VERTEX_SHADER,vsrc],[gl.FRAGMENT_SHADER,fsrc]] as const){const s=gl.createShader(t);if(!s)throw Error("glow shader");gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error("glow shader compile");gl.attachShader(p,s);gl.deleteShader(s);}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error("glow link");
  this.attrs=["p","s","c","a","k"].map(n=>gl.getAttribLocation(p,n));this.viewport=gl.getUniformLocation(p,"viewport");this.scale=gl.getUniformLocation(p,"scale");this.limit=gl.getUniformLocation(p,"limit");this.max=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
 }
 draw(points:Glow[],w:number,h:number,ratio:number){
  if(!points.length)return;const gl=this.gl;gl.useProgram(this.p);gl.bindBuffer(gl.ARRAY_BUFFER,this.b);const data=points.flatMap(p=>[p.x,p.y,p.size,...p.color,p.alpha,p.kind]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
  const sizes=[2,1,3,1,1],offset=[0,8,12,24,28];this.attrs.forEach((loc,i)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,sizes[i],gl.FLOAT,false,32,offset[i]);});
  gl.uniform2f(this.viewport,w,h);gl.uniform1f(this.scale,ratio);gl.uniform1f(this.limit,this.max);gl.drawArrays(gl.POINTS,0,points.length);
  this.attrs.forEach(loc=>gl.disableVertexAttribArray(loc));
 }
 dispose(){this.gl.deleteBuffer(this.b);this.gl.deleteProgram(this.p)}
}
