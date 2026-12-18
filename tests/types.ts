import {mosaic, newSeed, paletteOf, type Options} from '../packages/javascript/omosaic.js';

declare const image: ImageData;
const options: Options = {
  regions: [{x: 0, y: 0, width: 48, height: 16, seed: newSeed()}],
  palette: {base: '#ffffff', ink: '#161a22'}
};
const output = mosaic(image, options);
mosaic(image, {...options, palette: paletteOf(image)});
mosaic(image, {...options, palette: 'text'});
mosaic(image, {...options, palette: paletteOf(image, 'text')});
new ImageData(output.data, output.width, output.height);
