import {describe,it,expect} from "vitest";
import {icoMesh,rotate,perspective} from "../src/components/orbital-geometry";
describe("orbital evidence geometry",()=>{
 it("constructs a closed subdivided geodesic with manifold edges",()=>{
  const m=icoMesh(true);expect(m.vertices).toHaveLength(42);expect(m.faces).toHaveLength(80);expect(m.edges).toHaveLength(120);
  const counts=new Map<string,number>();for(const [a,b,c] of m.faces){for(const [x,y] of [[a,b],[b,c],[c,a]]){const k=[x,y].sort((p,q)=>p-q).join(":");counts.set(k,(counts.get(k)||0)+1)}}
  expect([...counts.values()].every(v=>v===2)).toBe(true);
 });
 it("supports the high-detail shell within a bounded mesh",()=>{
  const m=icoMesh(2);expect(m.vertices).toHaveLength(162);expect(m.faces).toHaveLength(320);expect(m.edges).toHaveLength(480);
  expect(m.vertices.every(v=>Math.abs(Math.hypot(...v)-1)<1e-8)).toBe(true);
 });
 it("rotates with preserved radius and projects nearer points larger",()=>{
  const r=rotate([1,0,0],1.2,.4,-.3);expect(Math.hypot(...r)).toBeCloseTo(1,8);
  const near=perspective([1,0,1],0,0,100);const far=perspective([1,0,-1],0,0,100);
  expect(near[0]).toBeGreaterThan(far[0]);
 });
});
