import * as ImagePicker from 'expo-image-picker';

import { choosePhoto, takePhoto } from './backgroundPhoto';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const picker = jest.mocked(ImagePicker);
const photo = { uri: 'file:///photo.jpg', width: 4000, height: 3000 };
const picked = { canceled: false, assets: [photo] } as never;
const cancelled = { canceled: true, assets: null } as never;

beforeEach(() => jest.clearAllMocks());

describe('takePhoto', () => {
  it('returns the picture that was taken', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    picker.launchCameraAsync.mockResolvedValue(picked);
    expect(await takePhoto()).toEqual({ status: 'ok', photo });
  });

  it('does not open the camera without permission', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as never);
    expect(await takePhoto()).toEqual({ status: 'denied' });
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('reports a cancelled shot and a missing camera', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
    picker.launchCameraAsync.mockResolvedValueOnce(cancelled);
    expect(await takePhoto()).toEqual({ status: 'cancelled' });
    picker.launchCameraAsync.mockRejectedValueOnce(new Error('no camera'));
    expect(await takePhoto()).toEqual({ status: 'unavailable' });
  });
});

describe('choosePhoto', () => {
  it('returns the chosen picture without asking for any permission', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(picked);
    expect(await choosePhoto()).toEqual({ status: 'ok', photo });
    expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  });

  it('treats a picture without a size as cancelled, since it cannot be placed', async () => {
    picker.launchImageLibraryAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///x.jpg' }],
    } as never);
    expect(await choosePhoto()).toEqual({ status: 'cancelled' });
  });

  it('reports a cancelled choice and a picker that fails', async () => {
    picker.launchImageLibraryAsync.mockResolvedValueOnce(cancelled);
    expect(await choosePhoto()).toEqual({ status: 'cancelled' });
    picker.launchImageLibraryAsync.mockRejectedValueOnce(new Error('boom'));
    expect(await choosePhoto()).toEqual({ status: 'unavailable' });
  });
});
