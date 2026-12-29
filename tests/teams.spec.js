import { test, expect } from '@playwright/test'
import { runner } from '../runtime/server.mjs'

test('owner manages members, app keys, alerts, team reports and revocation', async ({ page }) => {
  const service = runner('team-owner', {
    env: {},
    inventory: async () => ({ comfy: false, models: [] }),
    checkpointDir: async () => null,
  })
  await new Promise(resolve => service.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + service.address().port
  const post = (body, token = 'team-owner', path = '/control') => fetch(origin + path, {
    method:'POST',
    headers: { Authorization:'Bearer ' + token, 'Content-Type':'application/json' },
    body: JSON.stringify(body),
  })
  try {
    const setup = await post({ action:'deploy', name:'posters', config:{engine:'landscape'} })
    expect(setup.ok).toBeTruthy()
    await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { origin, token:'team-owner' } },origin)
    await page.goto('/#teams')
    const area = page.locator('.oc-body')
    const button = name => area.getByRole('button', { name, exact: true })
    await area.getByLabel('Team name').fill('Design')
    await button('Create team').click()
    await area.getByLabel('Member name').fill('Avery')
    await area.getByLabel('Permission').selectOption('creator')
    await button('Add member').click()
    await area.getByText('Avery', {exact:true}).waitFor()
    await button('Team keys').click()
    await area.getByLabel('Key name').fill('Posters key')
    await button('Create team key').click()
    const secret = await area.getByLabel('New team key').inputValue()
    await expect(button('Revoke')).toBeVisible()
    expect((await post({},secret,'/platform')).status).toBe(401)
    expect((await post({action:'summary'},secret)).ok).toBeFalsy()
    await button('Alerts').click()
    await area.getByLabel('Requests',{exact:true}).fill('1')
    await area.getByLabel('Block new requests at this limit').check()
    await button('Save request alert').click()
    await expect(area).toContainText('0 / 1')
    const job = {action:'submit',name:'posters',input:{prompt:'A morning hike'}}
    const result = await post(job,secret)
    expect(result.ok).toBeTruthy()
    const {id} = await result.json()
    expect((await post(job,secret)).ok).toBeFalsy()
    await expect.poll(async () => (await (await post({action:'result',id},secret)).json()).image)
      .toMatch(/^data:image\/png;base64,/)
    await button('Refresh').click()
    await expect(area.getByText('Locked',{exact:true})).toBeVisible()
    await page.reload()
    await button('Activity').click()
    await expect(area).toContainText('Limit reached')
    await expect(area).toContainText('Blocked request')
    const download = page.waitForEvent('download')
    await button('Export report').click()
    const {readFile} = await import('node:fs/promises')
    const file = await readFile(await (await download).path(),'utf8')
    expect(JSON.parse(file).usage[0]).toMatchObject({member:'Avery',requests:1,completed:1})
    expect(file.includes(secret)).toBe(false)
    for (const width of [1440,390]) {
      await page.setViewportSize({width,height:920})
      for (const tab of ['Members','Alerts','Activity','Team keys']) {
        await button(tab).click()
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      }
    }
    page.once('dialog', dialog => dialog.accept())
    await button('Revoke').click()
    await expect(button('Revoke')).toHaveCount(0)
    expect((await post({action:'result',id},secret)).status).toBe(401)
  } finally {
    service.close()
  }
})
