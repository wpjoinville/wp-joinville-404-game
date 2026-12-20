<?php
// Testes PHP sem WordPress: stubs registram as chamadas. Uso: php tests/php/run.php
$root = dirname(__DIR__, 2) . '/wp-joinville-404-game';
$main = $root . '/wp-joinville-404-game.php';

define('ABSPATH', __DIR__ . '/');
$GLOBALS['wpj'] = [];
function wpj_reset() { $GLOBALS['wpj'] = ['is_404' => false, 'calls' => [], 'filters' => [], 'actions' => [], 'scripts' => []]; }
wpj_reset();

function is_404() { return $GLOBALS['wpj']['is_404']; }
function add_filter($hook, $cb, $prio = 10, $args = 1) { $GLOBALS['wpj']['filters'][$hook][] = $cb; return true; }
function add_action($hook, $cb, $prio = 10, $args = 1) { $GLOBALS['wpj']['actions'][$hook][] = $cb; return true; }
function status_header($code) { $GLOBALS['wpj']['calls'][] = ['status_header', $code]; }
function nocache_headers() { $GLOBALS['wpj']['calls'][] = ['nocache_headers']; }
function wp_redirect() { $GLOBALS['wpj']['calls'][] = ['wp_redirect']; }
function wp_enqueue_script($h, $src = '', $deps = [], $ver = false, $foot = false) {
    $GLOBALS['wpj']['scripts'][$h] = ['src' => $src, 'deps' => $deps, 'ver' => $ver];
}
function plugin_dir_path($file) { return dirname($file) . '/'; }
function plugin_dir_url($file) { return 'http://example.test/wp-content/plugins/wp-joinville-404-game/'; }
function home_url($p = '') { return 'http://example.test' . $p; }
function esc_url($s) { return $s; }
function esc_html($s) { return htmlspecialchars($s); }
function esc_attr($s) { return htmlspecialchars($s); }
function __($s, $d = 'default') { return $s; }
function esc_html__($s, $d = 'default') { return htmlspecialchars($s); }
function esc_attr__($s, $d = 'default') { return htmlspecialchars($s); }
function wp_head() {}
function wp_footer() {}
function language_attributes() {}

$tests = [];
function teste($nome, $fn) { $GLOBALS['tests'][] = [$nome, $fn]; }
function afirma($ok, $msg = 'falhou') { if (!$ok) throw new Exception($msg); }
function carrega() {
    global $main;
    afirma(file_exists($main), 'arquivo principal não existe');
    require_once $main;
}
function callback_do_filtro($hook) {
    $cbs = $GLOBALS['wpj']['filters'][$hook] ?? [];
    afirma(count($cbs) === 1, "esperava 1 callback em $hook, veio " . count($cbs));
    return $cbs[0];
}
function registra_hooks() {
    // O arquivo é carregado uma vez; guarda os registros feitos na carga.
    static $feito = false;
    global $saved;
    if (!$feito) { carrega(); $saved = [$GLOBALS['wpj']['filters'], $GLOBALS['wpj']['actions']]; $feito = true; }
    $GLOBALS['wpj']['filters'] = $saved[0];
    $GLOBALS['wpj']['actions'] = $saved[1];
}

teste('Dado o arquivo principal, Quando leio o cabeçalho, Então tem os metadados do plugin e protege o acesso direto', function () use ($main) {
    afirma(file_exists($main), 'arquivo principal não existe');
    $src = file_get_contents($main);
    foreach (['Plugin Name: WP Joinville 404 Game', 'Text Domain: wp-joinville-404-game', 'Requires at least: 6.0', 'Requires PHP: 7.4', 'License: GPL-2.0-or-later'] as $linha) {
        afirma(strpos($src, $linha) !== false, "falta: $linha");
    }
    afirma(strpos($src, "defined( 'ABSPATH' ) || exit;") !== false || strpos($src, "defined('ABSPATH') || exit;") !== false, 'falta defined ABSPATH || exit');
});

teste('Dado is_404 verdadeiro, Quando template_include roda, Então devolve o templates/404.php do plugin', function () use ($root) {
    registra_hooks(); wpj_reset_calls();
    $GLOBALS['wpj']['is_404'] = true;
    $cb = callback_do_filtro('template_include');
    afirma($cb('/tema/index.php') === $root . '/templates/404.php', 'caminho errado');
});

teste('Dado is_404 falso, Quando template_include roda, Então devolve o template original', function () {
    registra_hooks(); wpj_reset_calls();
    $GLOBALS['wpj']['is_404'] = false;
    $cb = callback_do_filtro('template_include');
    afirma($cb('/tema/index.php') === '/tema/index.php', 'trocou fora da 404');
    afirma($GLOBALS['wpj']['calls'] === [], 'não devia chamar nada fora da 404');
});

teste('Dado a 404, Quando troca o template, Então mantém status 404 e nocache, sem redirect', function () {
    registra_hooks(); wpj_reset_calls();
    $GLOBALS['wpj']['is_404'] = true;
    callback_do_filtro('template_include')('/tema/index.php');
    $nomes = array_column($GLOBALS['wpj']['calls'], 0);
    afirma(in_array(['status_header', 404], $GLOBALS['wpj']['calls'], true), 'sem status_header(404)');
    afirma(in_array('nocache_headers', $nomes, true), 'sem nocache_headers');
    afirma(!in_array('wp_redirect', $nomes, true), 'não pode redirecionar');
    afirma(strpos(file_get_contents($GLOBALS['main_path']), 'exit;') === strrpos(file_get_contents($GLOBALS['main_path']), 'exit;'), 'exit só no guard de ABSPATH');
});

teste('Dado a 404, Quando wp_enqueue_scripts roda, Então enfileira core e game com dependência e versão filemtime; fora da 404 nada', function () use ($root) {
    registra_hooks(); wpj_reset_calls();
    $cbs = $GLOBALS['wpj']['actions']['wp_enqueue_scripts'] ?? [];
    afirma(count($cbs) === 1, 'sem callback em wp_enqueue_scripts');
    $GLOBALS['wpj']['is_404'] = false;
    $cbs[0]();
    afirma($GLOBALS['wpj']['scripts'] === [], 'enfileirou fora da 404');
    $GLOBALS['wpj']['is_404'] = true;
    $cbs[0]();
    $s = $GLOBALS['wpj']['scripts'];
    afirma(isset($s['wpj404-core'], $s['wpj404-input'], $s['wpj404-scene'], $s['wpj404-store'], $s['wpj404-game']), 'faltam handles');
    afirma(substr($s['wpj404-core']['src'], -19) === 'assets/game-core.js', 'src do core');
    afirma(substr($s['wpj404-game']['src'], -14) === 'assets/game.js', 'src do game');
    afirma(substr($s['wpj404-input']['src'], -20) === 'assets/game-input.js', 'src do input');
    afirma($s['wpj404-input']['deps'] === ['wpj404-core'], 'deps do input');
    afirma(substr($s['wpj404-scene']['src'], -20) === 'assets/game-scene.js', 'src do scene');
    afirma($s['wpj404-scene']['deps'] === ['wpj404-core'], 'deps do scene');
    afirma($s['wpj404-scene']['ver'] === filemtime($root . '/assets/game-scene.js'), 'versão filemtime do scene');
    afirma(substr($s['wpj404-store']['src'], -20) === 'assets/game-store.js', 'src do store');
    afirma($s['wpj404-store']['deps'] === [], 'deps do store');
    afirma($s['wpj404-store']['ver'] === filemtime($root . '/assets/game-store.js'), 'versão filemtime do store');
    afirma($s['wpj404-game']['deps'] === ['wpj404-core', 'wpj404-input', 'wpj404-scene', 'wpj404-store'], 'deps do game');
    afirma($s['wpj404-input']['ver'] === filemtime($root . '/assets/game-input.js'), 'versão filemtime do input');
    afirma($s['wpj404-game']['ver'] === filemtime($root . '/assets/game.js'), 'versão filemtime do game');
    afirma($s['wpj404-core']['ver'] === filemtime($root . '/assets/game-core.js'), 'versão filemtime do core');
});

teste('Dado o template da 404, Quando renderiza, Então tem canvas, link para home e toda saída escapada e traduzida', function () use ($root) {
    $arq = $root . '/templates/404.php';
    afirma(file_exists($arq), 'templates/404.php não existe');
    ob_start(); include $arq; $html = ob_get_clean();
    afirma(strpos($html, '<canvas id="wpj404-canvas"') !== false, 'sem canvas');
    afirma(strpos($html, 'href="http://example.test/"') !== false, 'sem link para home_url("/")');
    $src = file_get_contents($arq);
    preg_match_all('/<\?=\s*(\w+)|echo\s+(\w+)/', $src, $m, PREG_SET_ORDER);
    afirma(count($m) > 0, 'nenhuma saída dinâmica');
    foreach ($m as $x) {
        $fn = $x[1] !== '' ? $x[1] : $x[2];
        afirma(strpos($fn, 'esc_') === 0, "saída sem escape: $fn");
    }
    $texto = trim(strip_tags(preg_replace(['/<style.*?<\/style>/s', '/<\?(php|=).*?\?>/s'], '', $src)));
    afirma($texto === '', "texto fixo sem tradução: $texto");
    afirma(strpos($src, "'wp-joinville-404-game'") !== false, 'sem text domain');
});

teste('Dado o plugin, Quando confiro o disco, Então assets e template existem e php -l fica limpo', function () use ($root) {
    foreach (['assets/game-core.js', 'assets/game.js', 'assets/game-input.js', 'assets/game-scene.js', 'assets/game-store.js', 'templates/404.php', 'wp-joinville-404-game.php'] as $f) {
        afirma(file_exists("$root/$f"), "falta $f");
    }
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root));
    foreach ($it as $f) {
        if ($f->getExtension() === 'php') {
            exec('php -l ' . escapeshellarg($f->getPathname()) . ' 2>&1', $out, $code);
            afirma($code === 0, 'php -l falhou: ' . $f->getPathname());
        }
    }
});

function wpj_reset_calls() { $GLOBALS['wpj']['calls'] = []; $GLOBALS['wpj']['scripts'] = []; }
$GLOBALS['main_path'] = $main;

$falhas = 0;
foreach ($tests as [$nome, $fn]) {
    try { $fn(); echo "ok   - $nome\n"; }
    catch (Throwable $e) { $falhas++; echo "FAIL - $nome\n       " . $e->getMessage() . "\n"; }
}
printf("\n%d testes, %d passando, %d falhando\n", count($tests), count($tests) - $falhas, $falhas);
exit($falhas ? 1 : 0);
