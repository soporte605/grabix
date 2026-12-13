declare module 'clipper-lib' {
  interface IntPoint { X: number; Y: number }
  type Path = IntPoint[];
  type Paths = Path[];
  interface PolyNode { Contour(): Path; Childs(): PolyNode[]; IsHole(): boolean }
  // Biblioteca sin tipos oficiales: solo lo que usan los generadores (llaveros y acomodo).
  const ClipperLib: {
    Clipper: {
      new (): { AddPaths(p: Paths, t: number, cerrado: boolean): boolean; Execute(c: number, sol: Paths | PolyNode, f1: number, f2: number): boolean };
      CleanPolygons(p: Paths, d: number): Paths;
    };
    ClipperOffset: new (miter?: number, arco?: number) => { AddPaths(p: Paths, j: number, e: number): void; Execute(sol: Paths, d: number): void };
    PolyTree: new () => PolyNode;
    PolyType: { ptSubject: number; ptClip: number };
    ClipType: { ctUnion: number; ctDifference: number; ctIntersection: number };
    PolyFillType: { pftNonZero: number; pftEvenOdd: number };
    JoinType: { jtRound: number; jtMiter: number };
    EndType: { etClosedPolygon: number; etOpenRound: number };
  };
  export default ClipperLib;
}
