import { z } from 'zod';

import { parseRows } from '../query';

describe('parseRows (R14)', () => {
  it('keeps valid rows and skips invalid ones, logging only the id', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const schema = z.object({ id: z.string(), name: z.string() });
    const rows = parseRows(schema, [{ id: 'a', name: 'Robin' }, { id: 'b', name: 42 }, 'junk'], 'children');
    expect(rows).toEqual([{ id: 'a', name: 'Robin' }]);
    expect(warn).toHaveBeenCalledWith('skipped invalid row', 'children', 'b');
    expect(warn).toHaveBeenCalledWith('skipped invalid row', 'children', '?');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('42');
    warn.mockRestore();
  });
});
