import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './feedback';
import { Field, Select, TextArea } from './form';

describe('keyboard and assistive technology', () => {
  it('keeps the caret when a parent rerenders and uses the current close callback', () => {
    const closed = vi.fn();
    function Form() {
      const [open, setOpen] = useState(false);
      const [value, setValue] = useState('');
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <Dialog title="Edit" open={open} onClose={() => { closed(value); setOpen(false); }}>
            <input type="hidden" />
            <button>First</button>
            <TextArea label="Message" value={value} onChange={(e) => setValue(e.target.value)} />
            <button disabled>Disabled</button>
            <button hidden>Hidden</button>
          </Dialog>
        </>
      );
    }
    const host = document.createElement('div');
    host.id = 'root';
    document.body.append(host);
    const { unmount } = render(<Form />, { container: host });
    try {
      const opener = screen.getByText('Open');
      opener.focus();
      fireEvent.click(opener);
      const message = screen.getByLabelText('Message');
      expect(screen.getByText('First')).toHaveFocus();
      message.focus();
      fireEvent.change(message, { target: { value: 'Latest draft' } });
      expect(message).toHaveFocus();
      expect(host).toHaveAttribute('inert');
      fireEvent.keyDown(message, { key: 'Tab' });
      expect(screen.getByText('First')).toHaveFocus();
      fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
      expect(message).toHaveFocus();
      fireEvent.keyDown(message, { key: 'Escape' });
      expect(closed).toHaveBeenCalledExactlyOnceWith('Latest draft');
      expect(host).not.toHaveAttribute('inert');
      expect(opener).toHaveFocus();
    } finally {
      unmount();
      host.remove();
    }
  });

  it('links hints, caller descriptions, live feedback and current errors to their fields', () => {
    const { rerender } = render(
      <>
        <p id="external">Public</p>
        <Field id="custom" label="Name" hint="Latin letters" live="Available" aria-describedby="external" />
        <TextArea label="Message" hint="A short message" />
        <Select label="Topic" hint="Choose one"><option>Help</option></Select>
      </>,
    );
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Public Latin letters Available');
    expect(screen.getByLabelText('Message')).toHaveAccessibleDescription('A short message');
    expect(screen.getByLabelText('Topic')).toHaveAccessibleDescription('Choose one');
    rerender(
      <>
        <TextArea label="Message" hint="A short message" error="Required" />
        <Select label="Topic" error="Choose a different topic"><option>Help</option></Select>
      </>,
    );
    expect(screen.getByLabelText('Message')).toHaveAccessibleDescription('Required');
    expect(screen.getByLabelText('Message')).toBeInvalid();
    expect(screen.getByLabelText('Topic')).toHaveAccessibleDescription('Choose a different topic');
    expect(screen.getByLabelText('Topic')).toBeInvalid();
  });
});
