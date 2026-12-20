import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AdminTable } from './shared';

describe('AdminTable', () => {
  it('labels the scroll region and makes it reachable by keyboard without altering table semantics', async () => {
    render(<AdminTable label="admin.nav.payments"><thead><tr><th>Kod</th></tr></thead><tbody><tr><td>YND-DEMO-TEST</td></tr></tbody></AdminTable>);
    const region = screen.getByRole('region', { name: 'Tölovlar' });
    expect(region).toContainElement(screen.getByRole('table'));
    expect(screen.getByRole('cell')).toHaveTextContent('YND-DEMO-TEST');
    await userEvent.tab();
    expect(region).toHaveFocus();
  });
});
