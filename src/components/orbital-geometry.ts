/** Small dependency-free, mathematically projected 3D mesh. */
export type Vec3 = [number, number, number];
export type Face = [number, number, number];
export type Mesh = { vertices: Vec3[]; faces: Face[]; edges: [number, number][] };
export const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=(a:Vec3):Vec3=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
export const mul=(v:Vec3,s:number):Vec3=>[v[0]*s,v[1]*s,v[2]*s];
export function icoMesh(subdivide: boolean | number = false):Mesh {
  const phi=(1+Math.sqrt(5))/2;
  const vs:Vec3[]=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(v=>norm(v as Vec3));
  let fs:Face[]=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const levels = Math.min(2, Math.max(0, Math.floor(Number(subdivide))));
  for(let level=0; level<levels; level++){
    const cache=new Map<string,number>();
    const mid=(a:number,b:number)=>{
      const key=a<b?a+":"+b:b+":"+a;
      const hit=cache.get(key);if(hit!==undefined)return hit;
      const q=norm([ (vs[a][0]+vs[b][0])/2,(vs[a][1]+vs[b][1])/2,(vs[a][2]+vs[b][2])/2 ]);
      const idx=vs.push(q)-1;cache.set(key,idx);return idx;
    };
    fs=fs.flatMap(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]] as Face[];});
  }
  fs=fs.map(([a,b,c])=>dot(cross(sub(vs[b],vs[a]),sub(vs[c],vs[a])),vs[a])>0?[a,b,c]:[a,c,b]);
  const edgeMap=new Map<string,[number,number]>();
  fs.forEach(([a,b,c])=>{for(const [u,v] of [[a,b],[b,c],[c,a]]){const x=Math.min(u,v),y=Math.max(u,v);edgeMap.set(x+":"+y,[x,y]);}});
  return {vertices:vs,faces:fs,edges:[...edgeMap.values()]};
}
export function rotate(v:Vec3,yaw:number,tilt:number,roll=0):Vec3{
  let [x,y,z]=v;let c=Math.cos(yaw),s=Math.sin(yaw);[x,z]=[x*c+z*s,-x*s+z*c];
  c=Math.cos(tilt);s=Math.sin(tilt);[y,z]=[y*c-z*s,y*s+z*c];
  c=Math.cos(roll);s=Math.sin(roll);[x,y]=[x*c-y*s,x*s+y*c];return [x,y,z];
}
export function perspective(v:Vec3,cx:number,cy:number,r:number):[number,number,number]{
  const k=4.7/(4.7-v[2]);return [cx+v[0]*r*k,cy-v[1]*r*k,v[2]];
}
