export type Theme = 'iris' | 'cove' | 'ember' | 'ink';
export type Snippet = { name: string; before: string; after: string };
export type Hunk = Snippet & { from: number; to: number; ops?: string[] };
export type Token = { word: string; row: number; col: number; size: number; fill: string };
export interface Plan {
  tracks: { start?: Token; end?: Token }[];
  name: string;
  step: number;
  width: 1200;
  height: number;
  removed: number;
  added: number;
  oldRows: number;
  newRows: number;
}
export const themes: Record<Theme, string[]>;
export const snippets: Snippet[];
export function parsePatch(text: string, options?: { recordOps?: boolean }): Hunk[];
export function phase(time: number): number;
export function xml(value: unknown): string;
export function plan(input: Omit<Snippet, 'name'> & { name?: string }): Plan;
export function render(
  p: Plan,
  options?: { theme?: Theme; seconds?: number; time?: number },
): string;
export type PlaylistItem = Snippet & { seconds: number; caption?: string };
export type Manifest = {
  format: 'hunkflip/story-v1';
  title: string;
  theme: Theme;
  scenes: PlaylistItem[];
};
export type Scene = Required<PlaylistItem> & { index: number; start: number; plan: Plan };
export type Story = {
  title: string;
  theme: Theme;
  width: 1200;
  height: number;
  total: number;
  scenes: Scene[];
};
export const storyboardLimits: { scenes: number; tracks: number; bytes: number };
export function paginate(
  item: Snippet | Hunk,
  rows?: number,
): (Hunk & { oldCount: number; newCount: number })[];
export function compose(
  hunks: (Snippet | Hunk)[],
  options?: { title?: string; theme?: Theme; seconds?: number; rows?: number },
): Manifest;
export function compileStory(value: unknown): Story;
export function sceneAt(story: Story, at: number): { scene: Scene; progress: number };
export function renderStory(story: Story, options?: { at?: number; interactive?: boolean }): string;
export function storyHTML(story: Story): string;
export function schedule(story: Story): { at: number; delay: number }[];
export type Pixels = Uint8Array | Uint8ClampedArray;
export type Context = {
  canvas: { width: number; height: number };
  getImageData(x: number, y: number, w: number, h: number): { data: Pixels };
};
export function encodeGif(
  width: number,
  height: number,
  frames: { rgba: Pixels; delay: number }[],
): Uint8Array;
export function gifWriter(
  width: number,
  height: number,
  samples: Pixels[],
): { push(rgba: Pixels, delay: number): void; finish(): Uint8Array };
export function animateGif(
  seconds: number,
  capture: (t: number) => Promise<Context>,
  progress: (pct: number) => void,
): Promise<Uint8Array>;
export function storyGif(
  story: Story,
  raster: (svg: string, width: number, height: number) => Promise<Context>,
  options?: {
    width?: number;
    signal?: { throwIfAborted(): void };
    notify?: (i: number, count: number) => void;
  },
): Promise<Uint8Array>;
