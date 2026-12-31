import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { expect, it } from 'vitest';
import AdminRoutes from './routes';

it('offers a way back to admin from an unknown nested URL', () => {
  render(<MemoryRouter initialEntries={['/admin/unknown/test']}>
    <Routes><Route path="/admin/*" element={<AdminRoutes />} /></Routes>
  </MemoryRouter>);
  expect(screen.getByRole('link')).toHaveAttribute('href', '/admin');
});
