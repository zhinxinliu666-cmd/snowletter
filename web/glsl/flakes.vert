precision highp float;
attribute vec4 a_particle;
uniform mat4 u_vp,u_model;
uniform float u_time,u_pixel;
varying float v_alpha,v_gold,v_kind,v_crystal,v_angle;
void main(){
 float seed=a_particle.w;
 vec3 p=a_particle.xyz+vec3(0.,2.10,0.);
 vec4 clip=u_vp*u_model*vec4(p,1.);
 gl_Position=clip;
 float glint=.5+.5*sin(seed*148.+u_time*3.);
 float nearSide=smoothstep(.5,1.35,p.z);
 float size=(1.0+1.3*seed*seed+1.48*step(.97,seed)+nearSide*.68)*u_pixel*8./clip.w;
 v_crystal=step(.987,seed);
 v_angle=u_time*(seed-.96)*23.+seed*2073.;
 gl_PointSize=max(1.1,size*(1.+v_crystal*1.16));
 float raised=smoothstep(1.13,1.24,p.y);
 v_alpha=(.4+.44*seed+.12*glint)*raised;
 v_gold=step(.956,seed)-v_crystal;
 v_kind=step(.66,seed);
}
