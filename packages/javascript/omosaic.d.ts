/*!
MIT License

Copyright (c) 2026 OMosaic contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
export as namespace OMosaic;
export interface Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
}
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
  /** For repeatable experiments only. Two unsigned 32-bit integers. */
  seed?: readonly [number, number] | Uint32Array;
}
export interface Colors { base: string; ink: string }
declare const layoutBrand: unique symbol;
/** Opaque layout for repeat renders of the same crop. */
export interface TextLayout {
  readonly [layoutBrand]: true;
  readonly width: number;
  readonly height: number;
}
export interface Options {
  regions: readonly Region[];
  blockSize?: number;
  /** A paletteOf result is shared by all supplied regions. */
  palette?: 'auto' | 'text' | Colors | readonly Uint8ClampedArray[] | TextLayout;
  mode?: 'synthetic' | 'classic';
}
export function mosaic(image: Raster, options: Options): Raster & {data: Uint8ClampedArray<ArrayBuffer>};
export function newSeed(): Uint32Array;
export function tones(colors: Colors): Uint8ClampedArray[];
export function paletteOf(image: Raster, kind?: 'auto'): Uint8ClampedArray[];
export function paletteOf(image: Raster, kind: 'text'): Uint8ClampedArray[] | TextLayout;
