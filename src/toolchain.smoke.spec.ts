import { Test } from '@nestjs/testing';

describe('toolchain smoke', () => {
  it('loads Nest testing utilities on Node 26', async () => {
    const moduleRef = await Test.createTestingModule({}).compile();
    expect(moduleRef).toBeDefined();
    await moduleRef.close();
  });
});
