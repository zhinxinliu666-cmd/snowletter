precision highp float;
varying vec3 v_world,v_normal,v_color,v_local;
varying float v_kind;
uniform vec3 u_eye;
uniform sampler2D u_env,u_base;
uniform float u_aspect;
varying vec4 v_under;
const float PI=3.14159265;
vec3 envColor(vec3 dir){vec2 uv=vec2(atan(dir.z,dir.x)/(2.*PI)+.5,asin(clamp(dir.y,-1.,1.))/PI+.5);return texture2D(u_env,uv).rgb;}
float hash(vec2 q){return fract(sin(dot(q,vec2(52.46,61.41)))*4375.917);}
void main(){
 vec3 n=normalize(v_normal),v=normalize(u_eye-v_world),l=normalize(vec3(-.65,1.,.79)),r=normalize(vec3(.84,.68,.20));
 float dl=max(dot(n,l),0.),dr=max(dot(n,r),0.),nv=max(dot(n,v),0.);
 vec3 reflected=reflect(-v,n),env=envColor(reflected);
 float spec1=pow(max(dot(n,normalize(l+v)),0.),72.);
 float spec2=pow(max(dot(n,normalize(r+v)),0.),95.);
 float edge=pow(1.-nv,3.);
 vec3 col=v_color;
 if(v_kind<.5){
   float a=atan(v_local.x,v_local.z),grain=.5+.5*sin(25.*a+13.*sin(v_local.y*8.6+a*3.)+8.*sin(2.*a-v_local.y*11.));
   float hair=.5+.5*sin(a*196.+5.*grain+v_local.y*92.);
   col*=.66+.37*grain+.12*hair;
   col*=.56+.63*dl+.24*dr;col+=env*(.06+.08*edge)+vec3(.53,.32,.16)*spec1*.65;
 }else if(v_kind<1.5){
   float streak=.98+.028*sin(v_local.y*1600.+sin(v_local.x*27.));
   col=(v_color*(.20+.22*dl+.13*dr)+env*(.48+.29*edge)*(v_color*.67+.33))*streak;
   col+=vec3(1.,.82,.51)*spec1*.83+vec3(.94,.68,.39)*spec2*.60;
 }else if(v_kind<2.5){
   float fleck=(hash(floor(v_local.xz*340.))-.5)*.024;
   col=col*(.61+.36*dl+.13*dr)+vec3(.07,.085,.10)*pow(max(n.y,0.),4.)+fleck;
   col+=vec3(1.,.88,.71)*spec1*.12;
 }else if(v_kind<4.5){
   col*=.50+.56*dl+.28*dr;col+=env*.025+vec3(.79,.65,.42)*spec1*.13;
 }else{
   col=v_color*1.18+vec3(.09,.065,.02);
 }
 if(v_local.y<1.045 || (v_kind>1.5 && v_kind<2.5 && v_local.y<1.19)){
   vec2 uv=.5+.5*v_under.xy/v_under.w*vec2(max(1.,u_aspect),max(1.,1./u_aspect));
   vec4 baked=texture2D(u_base,uv);col=mix(col,baked.rgb,.94*smoothstep(.35,.8,baked.a));
 }
 gl_FragColor=vec4(col,1.);
}
