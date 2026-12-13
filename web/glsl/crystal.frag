precision highp float;
varying vec2 v_uv;
uniform sampler2D u_scene,u_env;
uniform vec3 u_eye,u_front,u_side,u_up,u_center,u_axis;
uniform vec2 u_centerUV,u_view;
uniform float u_tan,u_aspect;
const float PI=3.14159265;
vec3 environment(vec3 d){
 return texture2D(u_env,vec2(atan(d.z,d.x)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5)).rgb;
}
void main(){
 vec2 uv=v_uv;vec4 surface=texture2D(u_scene,uv);vec3 original=surface.rgb;
 vec2 coord=uv*2.-1.;
 vec3 ray=normalize(u_front+coord.x*u_aspect*u_tan*u_side+coord.y*u_tan*u_up);
 vec3 oc=u_eye-u_center;float b=dot(oc,ray),cc=dot(oc,oc)-1.52*1.52,disc=b*b-cc;
 if(disc<=0.){gl_FragColor=surface;return;}
 float root=sqrt(disc);vec3 hit=u_eye+ray*(-b-root);
 float relativeHeight=dot(hit-u_center,u_axis);
 if(relativeHeight< -1.095){gl_FragColor=surface;return;}
 vec3 n=normalize(hit-u_center);float facing=clamp(dot(n,-ray),0.,1.);
 vec2 delta=uv-u_centerUV;
 // Trace the second, concentric glass-to-water interface inside a 0.046-unit wall.
 vec3 inGlass=refract(ray,n,1./1.50),fromCenter=hit-u_center;
 float z=dot(fromCenter,inGlass);
 float d2=z*z-dot(fromCenter,fromCenter)+1.474*1.474;
 float innerT=max(0.,-z-sqrt(max(0.,d2)));
 vec3 inner=hit+innerT*inGlass;
 vec3 inWater=refract(inGlass,normalize(inner-u_center),1.50/1.333);
 vec3 bend=inWater-ray;
 vec2 optical=vec2(dot(bend,u_side)/u_aspect,dot(bend,u_up));
 vec2 sampleUV=uv-delta*(.018+.070*pow(1.-facing,1.5))+.031*optical;
 vec2 chroma=delta*(.001+.0052*pow(1.-facing,1.35));
 vec3 refr=vec3(texture2D(u_scene,sampleUV+chroma).r,texture2D(u_scene,sampleUV).g,texture2D(u_scene,sampleUV-chroma).b);
 vec3 refl=reflect(ray,n),env=environment(normalize(refl+vec3(u_view*.18,0.)));
 float edge=pow(1.-facing,3.3),fresnel=.026+.78*edge;
 vec3 color=refr*(vec3(.994,1.004,1.012)-vec3(.13,.08,.035)*pow(1.-facing,2.3));
 color=mix(color,env*.91+vec3(.04,.045,.042),fresnel);
 float luma=dot(env,vec3(.299,.587,.114));
 color+=env*(.052+.16*smoothstep(.51,.92,luma))*(.62+.38*(1.-facing));
 float line=.86*exp(-pow((facing-.147)/.031,2.))+.46*exp(-pow((facing-.065)/.016,2.))+.22*exp(-pow((facing-.257)/.032,2.));
 color+=mix(vec3(.26,.32,.39),vec3(.48,.36,.19),clamp(n.x*.7+.5,0.,1.))*line+vec3(.07,.085,.09)*edge;
 // Narrow softbox highlights follow the surface normal around the curved glass.
 vec3 L=normalize(vec3(-.70,.52,.48)+vec3(u_view*.09,0.));
 float windowL=exp(-pow((n.x-L.x)/.025,2.)-pow((n.y-L.y)/.135,2.))*smoothstep(.14,.5,n.z);
 float cool=exp(-pow((n.x-.86)/.025,2.)-pow((n.y-.22)/.23,2.))*smoothstep(.12,.45,n.z);
 color+=vec3(.72,.77,.8)*windowL*.53+vec3(.47,.33,.18)*cool*.48;
 // Warm reflections from the tree on the curved right edge of the dome.
 vec2 pin=n.xy+u_view*.038;
 for(int i=0;i<7;i++){
   float k=float(i);
   vec2 light=vec2(.65+.19*sin(1.8*k),.72-.132*k);
   vec2 offset=(pin-light)*vec2(1.6,1.);
   float dist=dot(offset,offset);
   color+=vec3(1.,.61,.25)*(.08*exp(-dist*620.)+.24*exp(-dist*11000.));
 }
 float lower=smoothstep(-1.095,-1.07,relativeHeight);
 gl_FragColor=vec4(color,max(surface.a,smoothstep(0.,.055,root)*lower));
}
