# WP Joinville 404 Game: Moinho de Ventos

Plugin WordPress que troca a página 404 por um jogo em Canvas com o tema do Meetup WP Joinville. O status HTTP continua 404.

## Como jogar
- Pegue as hortênsias com a cesta do Fritz (setas ou A/D; no toque, arraste). Pedras e hortênsias no chão tiram vida.
- Gire as pás do moinho para soprar (W/Q e S/E, ou botões na tela). O sopro gasta energia e recarrega parado.
- Três da mesma cor seguidas florescem; o combo aumenta o multiplicador (até x4).
- Enter, espaço ou toque começa e reinicia; P pausa; M liga e desliga o som (começa mudo).

## Instalação
Copie a pasta `wp-joinville-404-game/` para `wp-content/plugins/` e ative. Abra qualquer URL que não exista.

## Testes
- JavaScript: `node --test` na raiz (lógica pura em `assets/game-core.js`, `game-input.js`, `game-scene.js`, `game-store.js`).
- PHP: `php tests/php/run.php` (stubs, sem WordPress).

## WordPress Playground
O `blueprint.json` instala o plugin deste repositório (`git:directory`) e abre uma página que não existe, que cai na 404 com o jogo:

https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/wpjoinville/wp-joinville-404-game/main/blueprint.json

## Origem
Criado num dojo simulado de TDD/BDD (red, green, refactor) do Meetup #19.
