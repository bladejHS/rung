/* The picture in pieces, all of them grey (made once from the user's picture, 2026-12-25). */
const PIECES = { temple: 0, 'temple-edge': 0, statue: 0, 'statue-edge': 0, relief: 0, cracks: 0, bolt: 0, lightning: 0, storm: 0, iron: 0, 'iron-edge': 0 };
export type Piece = keyof typeof PIECES;
export interface Art { map: <T>(f: (image: HTMLImageElement, name: Piece) => T) => Record<Piece, T> }

async function load(name: Piece): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}opening/${name}.webp`;
  await image.decode();
  return image;
}

export async function loadArt(): Promise<Art> {
  const [temple, templeEdge, statue, statueEdge, relief, cracks, bolt, lightning, storm, iron, ironEdge] = await Promise.all([
    load('temple'), load('temple-edge'), load('statue'), load('statue-edge'), load('relief'), load('cracks'), load('bolt'), load('lightning'), load('storm'), load('iron'), load('iron-edge'),
  ]);
  return {
    map: (f) => ({
      temple: f(temple, 'temple'), 'temple-edge': f(templeEdge, 'temple-edge'), statue: f(statue, 'statue'), 'statue-edge': f(statueEdge, 'statue-edge'), relief: f(relief, 'relief'), cracks: f(cracks, 'cracks'),
      bolt: f(bolt, 'bolt'), lightning: f(lightning, 'lightning'), storm: f(storm, 'storm'), iron: f(iron, 'iron'), 'iron-edge': f(ironEdge, 'iron-edge'),
    }),
  };
}
