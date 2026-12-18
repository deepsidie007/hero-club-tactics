/** Extracted unchanged from OpenCiv GameMap.toCube/cubeToGrid (MIT, Ryan Grieb).
 * Shared by the original game and Magicrown, avoiding two coordinate conventions. */
export class HexGeometry {
  static toCube(gridX: number, gridY: number): { x: number; y: number; z: number } {
    const x = gridX - (gridY - (gridY & 1)) / 2;
    const z = gridY;
    return { x, y: -x - z, z };
  }
  static cubeToGrid(cube: { x: number; y: number; z: number }): [number, number] {
    const gridY = cube.z;
    return [cube.x + (gridY - (gridY & 1)) / 2, gridY];
  }
  static distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    const ac = this.toCube(a.x, a.y), bc = this.toCube(b.x, b.y);
    return Math.max(Math.abs(ac.x-bc.x),Math.abs(ac.y-bc.y),Math.abs(ac.z-bc.z));
  }
  static neighbors(x: number,y: number): [number,number][] {
    const c=this.toCube(x,y);
    return [[1,-1,0],[1,0,-1],[0,1,-1],[-1,1,0],[-1,0,1],[0,-1,1]].map(([dx,dy,dz])=>this.cubeToGrid({x:c.x+dx,y:c.y+dy,z:c.z+dz}));
  }
}

