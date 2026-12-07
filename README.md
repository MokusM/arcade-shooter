# Arcade Shooter

Браузерна аркадна гра-шутер на PixiJS. Керуй кораблем, знищуй астероїди та перемагай боса за обмежений час і кількість пострілів.

## Особливості

- 2 рівні: астероїди → бос
- таймер (60 с), залишок пострілів (10)
- Бос рухається, стріляє та має шкалу HP
- Постріли гравця та боса можуть знищувати одне одного
- Стартовий екран з правилами й керуванням, екрани перемоги та поразки з кнопкою «Play again»
- Поле масштабується під вікно; у вузькому високому вікні (телефон вертикально) воно стає портретним
- Сенсорне керування на телефоні й планшеті
- Ефекти: трасери зі слідом, вибухи з іскрами й уламками, спалах і тремтіння боса від влучання, струс екрана, зерно та віньєтка. Якщо в системі ввімкнено «менше руху» (`prefers-reduced-motion`), струсу й тремтіння боса немає, спалахи тьмяніші й не розростаються, а замість ланцюжка вибухів на корпусі боса лише дим
- Звук синтезовано в коді через Web Audio (жодного аудіофайлу): постріли, вибухи, удари по босу, відлік останніх 10 секунд, низький фоновий гул. Вимикається кнопкою або клавішею `M`, вибір запам'ятовується
- Пауза: `Esc` або кнопка в куті; гра сама стає на паузу, коли вкладку сховано, тож час не спливає за спиною. На паузі зупиняються й звук, і рендер: під розмитою карткою стоїть останній кадр
- Вібрація на телефоні при вибухах і влучаннях (де браузер її підтримує)
- «Рентген» (`X` або `?xray`): зони зіткнень, якими справді користуються правила, і цифри — FPS, частинки, час, стан боса

## Керування

| Клавіша | Дія |
|---------|-----|
| `←` / `→` | Рух корабля вліво / вправо |
| `Пробіл` | Постріл |
| `Enter` | Старт і «Play again» |
| `Esc` / `P` | Пауза |
| `M` | Звук увімк. / вимк. |
| `X` | «Рентген» |

Клавіші читаються за місцем на клавіатурі (`event.code`), тож `P`, `M` і `X` працюють і в українській розкладці. Поєднання з `Ctrl`, `Cmd` чи `Alt` гра не перехоплює: `Ctrl+P` відкриває друк, а не паузу.

На сенсорному екрані — кнопки `◀` `▶` і `Fire`: у вертикальному положенні вони в смузі під полем, у горизонтальному — поверх нижніх кутів поля.

## Правила

**Рівень 1** — знищ усі астероїди, щоб перейти далі.

**Рівень 2** — зменш HP боса до нуля.

**Поразка**, якщо:
- час вийшов;
- постріли закінчилися і на екрані немає куль;
- куля боса влучила в корабель.

**Перемога** — знищити боса на 2-му рівні.

## Технології

- [PixiJS](https://pixijs.com/) 8.13.2 — локальна копія `vendor/pixi.min.js` з npm-пакета `pixi.js@8.13.2` (без рядка `sourceMappingURL`), гра не залежить від CDN. Якщо PixiJS, WebGL або спрайти не завантажилися, замість «Loading» з'являється повідомлення про помилку
- Vanilla JavaScript (ES-модулі), без збірки
- Шрифти Spectral, Jost і JetBrains Mono (Google Fonts)
- Спрайти корабля, астероїдів, боса й уламків та фон згенеровано в Higgsfield; спрайти вирізано на прозорий фон

## Запуск

Гра складається з ES-модулів, тому `index.html` треба відкривати через будь-який статичний сервер, а не подвійним кліком з диска. Наприклад:

```
npm start
```

або те саме напряму: `npx serve .`. Збирати нічого не треба: `package.json` має лише цей скрипт.

## Структура проєкту

```
arcade-shooter/
├── index.html          # розмітка: поле, HUD, екрани, сенсорні кнопки
├── styles.css          # стилі сторінки, HUD та екранів
├── src/
│   ├── main.js         # точка входу: сцена Pixi, стан, ввід, запуск циклу
│   ├── config.js       # усі числа гри: правила, розміри, швидкості, таймінги
│   ├── state.js        # стан гри — звичайні об'єкти: гравець, астероїди, кулі, бос
│   ├── assets.js       # завантаження спрайтів
│   ├── player.js       # корабель: рух, нахил, віддача, загибель
│   ├── asteroids.js    # астероїди: розстановка, погойдування, розрив
│   ├── boss.js         # бос: поведінка, стрільба, шкала HP, влучання, вибух
│   ├── bullets.js      # кулі обох сторін: постріл, рух, сліди, прибирання
│   ├── collisions.js   # зіткнення (безперервні) і що з них випливає
│   ├── levels.js       # рівні, таймер, перемога й поразка, старт і «Play again»
│   ├── commands.js     # команди гравця: постріл, пауза, звук
│   ├── input.js        # клавіатура, кнопки на екрані, сенсорні кнопки → команди
│   ├── loop.js         # ігровий цикл на тікері Pixi, зміна розміру поля
│   ├── xray.js         # «рентген»: зони зіткнень і цифри
│   ├── debug.js        # ?debug: знімок стану для автоматичного проходження
│   ├── math.js         # randomBetween, clamp
│   ├── fx.js           # вигляд: текстури, частинки, трасери, вибухи, струс, тло
│   ├── ui.js           # масштабування поля, HUD, екрани, сенсорне керування
│   └── audio.js        # звук, синтезований через Web Audio
├── package.json        # npm start — локальний статичний сервер
├── vendor/
│   ├── pixi.min.js           # PixiJS 8.13.2
│   └── pixi.LICENSE.txt      # ліцензія MIT PixiJS
├── assets/
│   ├── ship.webp             # корабель
│   ├── asteroid-1…4.webp     # астероїди
│   ├── boss.webp             # бос
│   ├── bg.webp               # фон
│   ├── debris-1…9.webp       # уламки боса
│   └── favicon.ico
└── README.md
```

Стан гри — звичайні об'єкти в `state` (`state.player`, `state.asteroids[]`, `state.bullets[]`, `state.boss`…); кожна сутність тримає свій спрайт Pixi в полі `sprite`. Правила змінюють лише поля сутностей, а цикл наприкінці кадру переносить позиції на спрайти. Модулі отримують один об'єкт `game` (стан, застосунок Pixi, `ui`, `fx`, `audio`, текстури, шари сцени).

## Налаштування

Усі числа гри — у `src/config.js`:

- `RULES` — рівні (2), астероїди (8), HP боса (4), час на рівень (60 с), постріли (10)
- `SHIP`, `ASTEROID`, `BOSS`, `PLAYER_BULLET`, `BOSS_BULLET` — розміри, швидкості, зони зіткнень, таймінги боса
- `FIELD_LANDSCAPE` / `FIELD_PORTRAIT` — розмір поля в одиницях гри (1280×720 і 540×960); на екрані поле масштабується під вікно

## Вбудовування в іншу сторінку

`?embed` прибирає фон сторінки й світіння навколо поля, щоб гра жила в `<iframe>`:

```html
<iframe src="https://arcade-shooter-five.vercel.app/?embed" width="1280" height="720" allow="autoplay" title="Arcade Shooter"></iframe>
```

У цьому режимі гра надсилає батьківській сторінці `postMessage({ source: 'arcade-shooter', state })` на кожну зміну стану (`title`, `playing`, `paused`, `ended`).

## Для перевірки

- `?touch=1` показує сенсорні кнопки на комп'ютері, `?touch=0` ховає їх на телефоні.
- `?debug` додає `window.__arcadeShooter.snapshot()` — знімок стану гри лише для читання (рівень, час, постріли, позиції). Потрібен для автоматичного проходження.

## English

Arcade Shooter is a browser arcade game built with PixiJS: fly a ship, clear an asteroid field, then bring down a boss gunship before time or ammo runs out. Live: https://arcade-shooter-five.vercel.app.

- Rules: two levels. Level 1: destroy all 8 asteroids. Level 2: hit the gunship 4 times while dodging its fire. Each level gives you 60 seconds and 10 shots. You lose if time runs out, if you are out of shots with no bullets left on screen, or if a boss bullet hits your ship. Your bullets and the boss's can destroy each other.
- Controls: `←` / `→` move, `Space` shoots, `Enter` starts and plays again, `Esc` or `P` pauses, `M` toggles sound, `X` toggles the x-ray view (hitboxes and live stats). Keys work by physical position, so any keyboard layout is fine. On phones and tablets there are `◀` `▶` and `Fire` buttons; a tall narrow window switches the field to portrait.
- Code: small ES modules in `src/` (config, state, player, asteroids, boss, bullets, collisions, levels, input, loop); game state lives in plain objects that hold their Pixi sprites.
- Run: the game is plain JavaScript with ES modules and no build step, so serve the folder with any static server instead of opening `index.html` from disk, for example `npx serve .`
- Stack: PixiJS 8.13.2 (a local copy in `vendor/`, no CDN), vanilla JavaScript, sound synthesized with the Web Audio API (no audio files), `prefers-reduced-motion` turns off screen shake and the boss jolt, dims the flashes and drops the chain of blasts on the boss.
- Embedding: `?embed` drops the page background so the game fits in an `<iframe>`, and the game reports its state to the parent page with `postMessage`.
