import { test, expect } from '@playwright/test'
for(const width of [1440,390]){
  test('homepage and module handoffs at '+width, async ({page})=>{
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.setViewportSize({width,height:920})
    await page.route('https://**/*',r=>r.abort())
    await page.goto('/')
    await expect(page.locator('#home')).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    const bounds=await page.locator('#home h1').boundingBox()
    expect(Math.abs(bounds.x-(width===1440?68.56:20))).toBeLessThan(2)
    expect(Math.abs(bounds.y-(width===1440?302.61:216.81))).toBeLessThan(10)
    if(width===390)await page.locator('.fal-menu').click()
    await page.locator('#fal-links summary').first().click()
    await expect(page.locator('#fal-links details a').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await page.locator('.fal-switch button').last().click()
    await expect(page.locator('.fal-panel a')).toHaveAttribute('href','#playground/comfyui')
    await page.locator('.fal-groups button').nth(2).click()
    await expect(page.locator('.fal-cards a').first()).toContainText('image to 3d')
    await page.locator('.fal-panel a').click()
    await expect(page.locator('#playground')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.fal-window')).toBeVisible()
    expect(errors).toEqual([])
  })
}
