<?php
defined( 'ABSPATH' ) || exit;
?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?php echo esc_html__( 'Página não encontrada', 'wp-joinville-404-game' ); ?></title>
	<style>
		body{margin:0;background:#EFF2FF;color:#1E1E1E;font-family:Inter,system-ui,sans-serif;text-align:center}
		main{max-width:640px;margin:0 auto;padding:12px}
		h1{font-size:1.1rem}
		a{color:#204184}
		#wpj404-canvas{display:block;width:100%;height:auto;aspect-ratio:4/3;touch-action:none;background:#EFF2FF}
	</style>
	<?php wp_head(); ?>
</head>
<body>
	<main>
		<h1><?php echo esc_html__( 'Esta página não existe, mas o Fritz tem hortênsias para pegar.', 'wp-joinville-404-game' ); ?></h1>
		<canvas id="wpj404-canvas" width="640" height="480" aria-label="<?php echo esc_attr__( 'Jogo Moinho de Ventos', 'wp-joinville-404-game' ); ?>"></canvas>
		<p><a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo esc_html__( 'Voltar para o início', 'wp-joinville-404-game' ); ?></a></p>
	</main>
	<?php wp_footer(); ?>
</body>
</html>
