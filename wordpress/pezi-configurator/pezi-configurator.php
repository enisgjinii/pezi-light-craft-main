<?php
/**
 * Plugin Name: PEZI Lightbox Configurator
 * Plugin URI: https://pezi.fr/
 * Description: Embeds the PEZI 3D lightbox configurator, validates personalisation, stores artwork, and adds items to WooCommerce without losing manufacturing data.
 * Version: 1.0.0
 * Author: PEZI
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * WC requires at least: 8.0
 * Text Domain: pezi-configurator
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

define('PEZI_CONFIGURATOR_VERSION', '1.0.0');
define('PEZI_CONFIGURATOR_PATH', plugin_dir_path(__FILE__));
define('PEZI_CONFIGURATOR_URL', plugin_dir_url(__FILE__));

require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-settings.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-rest.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-cart.php';
require_once PEZI_CONFIGURATOR_PATH . 'includes/class-pezi-embed.php';

add_action(
    'plugins_loaded',
    static function () {
        load_plugin_textdomain('pezi-configurator');
        Pezi_Configurator_Settings::init();
        Pezi_Configurator_REST::init();
        Pezi_Configurator_Cart::init();
        Pezi_Configurator_Embed::init();
    }
);

register_activation_hook(
    __FILE__,
    static function () {
        Pezi_Configurator_Settings::install_defaults();
        flush_rewrite_rules();
    }
);
