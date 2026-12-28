import assert from 'node:assert/strict';

// A signed-in customer in the local disposable DEMO only. Never log account responses.
export async function profileEditor(page, web) {
  assert.equal(new URL(web).hostname, '127.0.0.1');
  await page.goto(web + '/account');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const edit = () => button('Tahrirlaş').click();
  const city = page.getByLabel('Şahar', { exact: true });
  const writes = [];
  const track = (request) => {
    if (request.method() !== 'PUT' || request.url() !== web + '/api/v1/auth/profile') return;
    const data = request.postDataJSON();
    if ('city' in data || 'age' in data || 'gender' in data || 'date_of_birth' in data) {
      writes.push({ city: data.city, fields: Object.keys(data).sort() });
    }
  };
  await edit();
  page.on('request', track);
  try {
    assert.equal(await page.getByLabel('Yoş').getAttribute('readonly') !== null, true);
    await page.getByText('Yoş tuğilgan sanadan hisoblanadi.').waitFor();
    const original = await city.inputValue();
    const updated = original === 'Samarqand' ? 'Buxoro' : 'Samarqand';
    await city.fill(updated);
    await button('Bekor qiliş').click();
    await edit();
    assert.equal(await city.inputValue(), original);
    assert.equal(writes.length, 0);
    await city.fill(' ' + updated + ' ');
    await button('Saqlaş').click();
    await page.getByText('Profil saqlandi.').waitFor();
    await edit();
    assert.equal(await city.inputValue(), updated);
    await city.fill(original);
    await button('Bekor qiliş').click();
    await page.reload();
    await edit();
    assert.equal(await city.inputValue(), updated);
    assert.deepEqual(writes, [{ city: updated, fields: ['city', 'gender'] }]);
    await button('Bekor qiliş').click();
  } finally {
    page.off('request', track);
  }
}
