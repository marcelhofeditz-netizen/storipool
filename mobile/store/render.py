# Erzeugt die Store-Bilder: python3 mobile/store/render.py (aus dem Repo-Wurzelordner)
import asyncio, pathlib
from PIL import Image
from playwright.async_api import async_playwright
D = pathlib.Path(__file__).parent
async def main():
    (D / 'bilder').mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for i in range(1, 5):
            pg = await b.new_page(viewport={'width': 1320, 'height': 2868})
            await pg.goto((D / f's{i}.html').as_uri()); await pg.wait_for_timeout(300)
            ios = D / 'bilder' / f'ios-{i}.png'
            await pg.screenshot(path=str(ios))
            im = Image.open(ios).convert('RGB'); s = 1920 / 2868
            im = im.resize((int(1320 * s), 1920)); c = Image.new('RGB', (1080, 1920), (11, 10, 18)); c.paste(im, ((1080 - im.width) // 2, 0)); c.save(D / 'bilder' / f'play-{i}.png')
        pg = await b.new_page(viewport={'width': 1024, 'height': 500}); await pg.goto((D / 'fg.html').as_uri()); await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(D / 'bilder' / 'feature.png'))
        await b.close()
asyncio.run(main())
