import { getDocs, writeBatch } from 'firebase/firestore';

import { deleteAllDocs } from './deleteAll';

jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  getDocs: jest.fn(),
  limit: jest.fn(),
  query: jest.fn((source: unknown) => source),
  writeBatch: jest.fn(),
}));

const mockGetDocs = jest.mocked(getDocs);
const mockWriteBatch = jest.mocked(writeBatch);

const page = (n: number) => ({
  empty: n === 0,
  size: n,
  docs: Array.from({ length: n }, (_, i) => ({ ref: { id: `d${i}` } })),
});

function stubBatches() {
  const batches: { delete: jest.Mock; commit: jest.Mock }[] = [];
  mockWriteBatch.mockImplementation((() => {
    const batch = { delete: jest.fn(), commit: jest.fn().mockResolvedValue(undefined) };
    batches.push(batch);
    return batch;
  }) as unknown as typeof writeBatch);
  return batches;
}

beforeEach(() => jest.clearAllMocks());

describe('deleteAllDocs', () => {
  it('does nothing for an empty collection', async () => {
    const batches = stubBatches();
    mockGetDocs.mockResolvedValue(page(0) as never);
    await deleteAllDocs({} as never);
    expect(batches).toHaveLength(0);
  });

  it('deletes a short collection in one batch without asking again', async () => {
    const batches = stubBatches();
    mockGetDocs.mockResolvedValue(page(3) as never);
    await deleteAllDocs({} as never);
    expect(batches).toHaveLength(1);
    expect(batches[0].delete).toHaveBeenCalledTimes(3);
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
  });

  it('keeps going, a chunk at a time, while chunks come back full', async () => {
    const batches = stubBatches();
    mockGetDocs
      .mockResolvedValueOnce(page(400) as never)
      .mockResolvedValueOnce(page(400) as never)
      .mockResolvedValueOnce(page(7) as never);
    await deleteAllDocs({} as never);
    expect(batches.map((b) => b.delete.mock.calls.length)).toEqual([400, 400, 7]);
    expect(batches.every((b) => b.commit.mock.calls.length === 1)).toBe(true);
  });
});
