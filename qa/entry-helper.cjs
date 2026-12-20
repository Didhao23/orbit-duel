const assert = require('node:assert/strict');
module.exports = async function earn(page, count = 1) {
  await page.waitForSelector('#train');
  for (let j = 0; j < count; j++) {
    await page.click('#train');
    await page.waitForSelector('[data-quiz]');
    const scores = await page.evaluate(() => {
      const nums = (el) => [...el.querySelectorAll('span')].map((v) => Number(v.textContent));
      const [values, enemy] = [...document.querySelectorAll('.drill>div')].map(nums);
      return [...document.querySelectorAll('[data-quiz]')]
        .map(nums)
        .map((a) => a.reduce((sum, v, i) => sum + Math.sign(v - enemy[i]) * values[i], 0));
    });
    await page
      .locator('[data-quiz]')
      .nth(scores.indexOf(Math.max(...scores)))
      .click();
    await page.waitForSelector('#leaveDrill');
    assert.match(await page.textContent('#quizResult'), /\+3 zecOrbit/);
    await page.click('#leaveDrill');
    await page.waitForSelector('#joinGame:visible');
  }
};
