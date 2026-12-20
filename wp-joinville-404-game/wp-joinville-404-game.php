<?php
/**
 * Plugin Name: WP Joinville 404 Game
 * Description: Troca a página 404 por um jogo em Canvas com o tema do Meetup WP Joinville.
 * Version: 0.1.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 * Text Domain: wp-joinville-404-game
 */

defined( 'ABSPATH' ) || exit;

/**
 * Na 404, usa o template do plugin e mantém o status HTTP 404.
 *
 * @param string $template Template original.
 * @return string
 */
function wpj404_template_include( $template ) {
	if ( ! is_404() ) {
		return $template;
	}
	status_header( 404 );
	nocache_headers();
	return plugin_dir_path( __FILE__ ) . 'templates/404.php';
}
add_filter( 'template_include', 'wpj404_template_include' );

/**
 * Enfileira o núcleo e o jogo só na 404, com versão pela data do arquivo.
 */
function wpj404_enqueue() {
	if ( ! is_404() ) {
		return;
	}
	$dir = plugin_dir_path( __FILE__ );
	$url = plugin_dir_url( __FILE__ );
	wp_enqueue_script( 'wpj404-core', $url . 'assets/game-core.js', array(), filemtime( $dir . 'assets/game-core.js' ), true );
	wp_enqueue_script( 'wpj404-input', $url . 'assets/game-input.js', array( 'wpj404-core' ), filemtime( $dir . 'assets/game-input.js' ), true );
	wp_enqueue_script( 'wpj404-store', $url . 'assets/game-store.js', array(), filemtime( $dir . 'assets/game-store.js' ), true );
	wp_enqueue_script( 'wpj404-scene', $url . 'assets/game-scene.js', array( 'wpj404-core' ), filemtime( $dir . 'assets/game-scene.js' ), true );
	wp_enqueue_script( 'wpj404-game', $url . 'assets/game.js', array( 'wpj404-core', 'wpj404-input', 'wpj404-scene', 'wpj404-store' ), filemtime( $dir . 'assets/game.js' ), true );
}
add_action( 'wp_enqueue_scripts', 'wpj404_enqueue' );
