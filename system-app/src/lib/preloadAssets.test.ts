const mockLoadAsync = jest.fn();

jest.mock('expo-image', () => ({
  Image: { loadAsync: (...args: unknown[]) => mockLoadAsync(...args) },
}));

beforeEach(() => {
  mockLoadAsync.mockReset();
});

describe('preloadAssets', () => {
  function fresh() {
    let mod!: typeof import('./preloadAssets');
    let images!: typeof import('./decodedImages');
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('./preloadAssets');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      images = require('./decodedImages');
    });
    return { ...mod, ...images };
  }

  it('decodes the pictures it is given and keeps them for the screen to draw', async () => {
    mockLoadAsync.mockImplementation(async (source: number) => ({ source }));
    const { preloadAssets, decodedImage } = fresh();
    await preloadAssets([7, 8]);
    expect(decodedImage(7)).toEqual({ source: 7 });
    expect(decodedImage(8)).toEqual({ source: 8 });
  });

  it('does not decode a picture twice, or one that is already in flight', async () => {
    mockLoadAsync.mockImplementation(async (source: number) => ({ source }));
    const { preloadAssets } = fresh();
    await Promise.all([preloadAssets([7]), preloadAssets([7, 8])]);
    await preloadAssets([7, 8]);
    expect(mockLoadAsync.mock.calls.map(([source]) => source).sort()).toEqual([7, 8]);
  });

  it('ignores things that are not bundled assets, and pictures that fail', async () => {
    mockLoadAsync.mockRejectedValue(new Error('bad'));
    const { preloadAssets, decodedImage } = fresh();
    await expect(preloadAssets([{ uri: 'x' }, 'y', 9])).resolves.toBeUndefined();
    expect(mockLoadAsync).toHaveBeenCalledTimes(1);
    expect(decodedImage(9)).toBeUndefined();
  });
});
