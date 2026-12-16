const mockLoadAsync = jest.fn();

jest.mock('expo-image', () => ({
  Image: { loadAsync: (...args: unknown[]) => mockLoadAsync(...args) },
}));
jest.mock('@/lib/imageAssets', () => ({ IMAGE_ASSETS: [1, 2, 3] }));

beforeEach(() => {
  mockLoadAsync.mockReset();
});

/** A fresh copy of the module, because it remembers that it already ran. */
function freshPreload(): () => Promise<void> {
  let preloadImages!: () => Promise<void>;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    preloadImages = require('./preloadImages').preloadImages;
  });
  return preloadImages;
}

describe('preloadImages', () => {
  it('loads every bundled picture once, even if called again', async () => {
    mockLoadAsync.mockResolvedValue({});
    const preloadImages = freshPreload();
    await Promise.all([preloadImages(), preloadImages()]);
    expect(mockLoadAsync.mock.calls.map(([source]) => source)).toEqual([1, 2, 3]);
  });

  it('skips a picture that fails instead of failing the rest', async () => {
    mockLoadAsync.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('bad'));
    mockLoadAsync.mockResolvedValueOnce({});
    const preloadImages = freshPreload();
    await expect(preloadImages()).resolves.toBeUndefined();
    expect(mockLoadAsync).toHaveBeenCalledTimes(3);
  });
});
